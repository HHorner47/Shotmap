-- Issue #32 PR③-A。polygon.ts と同じ10進座標で判定する。幾何計算はすべて numeric。
-- PR①の列単位の書き込み権限はそのままにし、更新番号はDBだけで管理する。
alter table public.rooms add column range_revision bigint not null default 0;
revoke insert (range_revision), update (range_revision) on public.rooms from public, anon, authenticated;

create type private.room_point as (x numeric, y numeric);
create type private.room_fraction as (num numeric, den numeric);

-- JSONの順を保つ。形式の検査は下の validate_room_polygon で行う。
create function private.room_points(vertices jsonb) returns private.room_point[]
language sql immutable strict set search_path = '' as $$
  select array_agg(row((v->>'x')::numeric, (v->>'y')::numeric)::private.room_point order by i)
  from jsonb_array_elements(vertices) with ordinality as t(v, i)
$$;

create function private.room_cross(a private.room_point, b private.room_point, c private.room_point)
returns numeric language sql immutable strict set search_path = '' as $$
  select ((b).x - (a).x) * ((c).y - (a).y) - ((b).y - (a).y) * ((c).x - (a).x)
$$;

-- 2: 辺の途中同士で横切る、1: 接触・同一直線上の重なり、0: 離れている。
create function private.room_segment_relation(
  a private.room_point, b private.room_point, c private.room_point, d private.room_point
) returns integer language plpgsql immutable strict set search_path = '' as $$
declare
  s1 numeric;
  s2 numeric;
begin
  if greatest(a.x, b.x) < least(c.x, d.x) or greatest(c.x, d.x) < least(a.x, b.x)
     or greatest(a.y, b.y) < least(c.y, d.y) or greatest(c.y, d.y) < least(a.y, b.y) then
    return 0;
  end if;
  s1 := sign(private.room_cross(a, b, c)) * sign(private.room_cross(a, b, d));
  s2 := sign(private.room_cross(c, d, a)) * sign(private.room_cross(c, d, b));
  if s1 > 0 or s2 > 0 then return 0; end if;
  if s1 < 0 and s2 < 0 then return 2; end if;
  return 1;
end;
$$;

create function private.validate_room_polygon(vertices jsonb, image_width integer, image_height integer)
returns void language plpgsql immutable set search_path = '' set extra_float_digits = 3 as $$
declare
  pts private.room_point[];
  n integer;
  a private.room_point;
  b private.room_point;
  c private.room_point;
  area2 numeric := 0;
begin
  -- 配列・3点以上は rooms_vertices_array でも保証する。
  if jsonb_typeof(vertices) is distinct from 'array' or jsonb_array_length(vertices) < 3
     or exists (
       select 1 from jsonb_array_elements(vertices) as t(v)
       where jsonb_typeof(v->'x') is distinct from 'number'
          or jsonb_typeof(v->'y') is distinct from 'number'
          or v <> jsonb_build_object('x', v->'x', 'y', v->'y')
     ) then
    raise exception '部屋の頂点には数値の x と y だけを持つ点を3つ以上指定してください' using errcode = '23514';
  end if;
  if exists (select 1 from jsonb_array_elements(vertices) group by value having count(*) > 1) then
    raise exception '部屋の頂点が重複しています' using errcode = '23514';
  end if;

  pts := private.room_points(vertices);
  n := cardinality(pts);
  for i in 1..n loop
    a := pts[i];
    b := pts[i % n + 1];
    c := pts[(i + 1) % n + 1];
    if a.x not between 0 and image_width or a.y not between 0 and image_height then
      raise exception '部屋の頂点が図面の外にあります' using errcode = '23514';
    end if;
    -- 直接送られた高精度の値がブラウザの数値に戻すと変わる場合は拒否する。
    -- float8 は往復の検査だけに使い、座標の丸めや図形の判定には使わない。
    if a.x <> a.x::float8::text::numeric or a.y <> a.y::float8::text::numeric then
      raise exception '頂点の座標をブラウザで同じ精度で表せません' using errcode = '23514';
    end if;
    area2 := area2 + a.x * b.y - a.y * b.x;
    if private.room_cross(a, b, c) = 0 and
       (b.x not between symmetric a.x and c.x or b.y not between symmetric a.y and c.y) then
      raise exception '部屋の辺が折り返しています' using errcode = '23514';
    end if;
  end loop;
  if area2 = 0 then
    raise exception '部屋の面積が0です' using errcode = '23514';
  end if;
  for i in 1..n loop
    for j in (i + 2)..n loop
      if i = 1 and j = n then continue; end if;
      if private.room_segment_relation(pts[i], pts[i % n + 1], pts[j], pts[j % n + 1]) <> 0 then
        raise exception '部屋の辺が交差または接触しています' using errcode = '23514';
      end if;
    end loop;
  end loop;
exception when numeric_value_out_of_range then
  raise exception '頂点の座標が扱える数値の範囲を超えています' using errcode = '23514';
end;
$$;

-- 頂点を通らない高さでの交点を左から並べる。2点ずつが内部区間。
-- y は2倍、x は分母が正の分数のまま扱い、除算・固定許容誤差を使わない。
create function private.room_crossings(pts private.room_point[], twice_y numeric)
returns private.room_fraction[] language plpgsql immutable strict set search_path = '' as $$
declare
  xs private.room_fraction[] := '{}';
  a private.room_point;
  b private.room_point;
  x private.room_fraction;
  j integer;
begin
  for i in 1..cardinality(pts) loop
    a := pts[i];
    b := pts[i % cardinality(pts) + 1];
    if twice_y <= 2 * least(a.y, b.y) or twice_y >= 2 * greatest(a.y, b.y) then continue; end if;
    x.den := 2 * (b.y - a.y);
    x.num := a.x * x.den + (b.x - a.x) * (twice_y - 2 * a.y);
    if x.den < 0 then
      x.num := -x.num;
      x.den := -x.den;
    end if;
    j := cardinality(xs);
    while j > 0 and (xs[j]).num * x.den > x.num * (xs[j]).den loop
      xs[j + 1] := xs[j];
      j := j - 1;
    end loop;
    xs[j + 1] := x;
  end loop;
  return xs;
end;
$$;

create function private.room_polygons_overlap(a private.room_point[], b private.room_point[])
returns boolean language plpgsql immutable strict set search_path = '' as $$
declare
  ys numeric[];
  twice_y numeric;
  left_x private.room_fraction[];
  right_x private.room_fraction[];
  ia integer;
  ib integer;
begin
  if (select max(x) from unnest(a)) <= (select min(x) from unnest(b))
     or (select max(x) from unnest(b)) <= (select min(x) from unnest(a))
     or (select max(y) from unnest(a)) <= (select min(y) from unnest(b))
     or (select max(y) from unnest(b)) <= (select min(y) from unnest(a)) then
    return false;
  end if;
  for i in 1..cardinality(a) loop
    for j in 1..cardinality(b) loop
      if private.room_segment_relation(a[i], a[i % cardinality(a) + 1],
                                       b[j], b[j % cardinality(b) + 1]) = 2 then
        return true;
      end if;
    end loop;
  end loop;

  -- 横切りがなければ頂点の高さの間で辺の左右順は変わらない。各帯の中央だけで比較する。
  select array_agg(distinct y order by y) into ys from unnest(a || b);
  for k in 2..cardinality(ys) loop
    twice_y := ys[k - 1] + ys[k];
    left_x := private.room_crossings(a, twice_y);
    right_x := private.room_crossings(b, twice_y);
    ia := 1;
    ib := 1;
    while ia < cardinality(left_x) and ib < cardinality(right_x) loop
      if (left_x[ia+1]).num * (right_x[ib]).den <= (right_x[ib]).num * (left_x[ia+1]).den then
        ia := ia + 2;
      elsif (right_x[ib+1]).num * (left_x[ia]).den <= (left_x[ia]).num * (right_x[ib+1]).den then
        ib := ib + 2;
      else
        return true;
      end if;
    end loop;
  end loop;
  return false;
end;
$$;

-- 画像パスが同じなら寸法は不変。部屋を読み直したり、部屋のロックを取ったりしない。
create function private.check_plan_image_size() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.image_path is not distinct from old.image_path
     and (new.width is distinct from old.width or new.height is distinct from old.height) then
    raise exception '同じ補正画像の寸法は変更できません。図面を再補正してください' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function private.check_plan_image_size() from public, anon, authenticated;
create trigger check_plan_image_size before update of width, height on public.plans
  for each row execute function private.check_plan_image_size();

-- 図面の更新で行ロックを取得した後、最新の部屋を読む。部屋側の行ロックは取らない。
create function private.check_plan_image_path_reuse() returns trigger
language plpgsql volatile security invoker set search_path = '' as $$
begin
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception '図面の再補正は READ COMMITTED で保存してください' using errcode = '0A000';
  end if;
  if exists (
    select 1 from public.rooms r
    where r.site_id = new.site_id and r.plan_id = new.id and r.plan_image_path = new.image_path
  ) then
    raise exception '部屋が参照している補正画像は再利用できません' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function private.check_plan_image_path_reuse() from public, anon, authenticated;
create trigger check_plan_image_path_reuse after update of image_path on public.plans
  for each row when (old.image_path is distinct from new.image_path)
  execute function private.check_plan_image_path_reuse();

-- PR①の行トリガーを引き続き使う。古い部屋に同じ vertices を明示しても拒否する。
-- ここで FOR SHARE を取ると後のロック昇格で競合するため、図面のロックは文末にまとめる。
create or replace function private.check_room_vertices() returns trigger
language plpgsql volatile security invoker set search_path = '' as $$
declare
  image_width integer;
  image_height integer;
begin
  select p.width, p.height into image_width, image_height
    from public.plans p
    where p.site_id = new.site_id and p.id = new.plan_id and p.image_path = new.plan_image_path;
  if not found then
    raise exception '図面または補正画像が一致しません。図面を読み込み直してください' using errcode = '23514';
  end if;
  perform private.validate_room_polygon(new.vertices, image_width, image_height);
  return new;
end;
$$;

-- UPDATE OF は同じ値の再送にも反応する。WITH句で複数のUPDATEがあっても
-- 文末の遷移表から範囲を更新した行を識別できるよう、その行の番号だけを進める。
create function private.bump_room_range_revision() returns trigger
language plpgsql volatile security invoker set search_path = '' as $$
begin
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception '部屋の範囲は READ COMMITTED で保存してください' using errcode = '0A000';
  end if;
  new.range_revision := old.range_revision + 1;
  return new;
end;
$$;

revoke all on function private.bump_room_range_revision() from public, anon, authenticated;
create trigger bump_room_range_revision
  before update of vertices, plan_image_path, site_id, plan_id on public.rooms
  for each row execute function private.bump_room_range_revision();

-- INSERT と UPDATE の各文で全行が反映されてから、対象図面を同じ順序でロックする。
-- ロック待ちの前のスナップショットで比較しない。既存の部屋には追加の行ロックを取らない。
create function private.check_room_overlaps() returns trigger
language plpgsql volatile security invoker set search_path = '' as $$
declare
  candidate record;
  image_width integer;
  image_height integer;
  pts private.room_point[];
begin
  for candidate in select * from new_rooms order by plan_id, id loop
    if tg_op = 'UPDATE' then
      -- 名前だけの変更は要再設定の部屋でも許可する。同一頂点の再送は番号が変わる。
      if exists (
        select 1 from old_rooms o
        where o.id = candidate.id and o.range_revision = candidate.range_revision
          and o.site_id = candidate.site_id and o.plan_id = candidate.plan_id
          and o.plan_image_path = candidate.plan_image_path and o.vertices = candidate.vertices
      ) then continue; end if;
    end if;

    if current_setting('transaction_isolation') <> 'read committed' then
      raise exception '部屋の範囲は READ COMMITTED で保存してください' using errcode = '0A000';
    end if;
    -- 外部キーの KEY SHARE とは競合せず、同じ図面への他の保存と再補正を待たせる。
    select p.width, p.height into image_width, image_height
      from public.plans p
      where p.site_id = candidate.site_id and p.id = candidate.plan_id
        and p.image_path = candidate.plan_image_path
      for no key update;
    if not found then
      raise exception '図面または補正画像が一致しません。図面を読み込み直してください' using errcode = '23514';
    end if;

    pts := private.room_points(candidate.vertices);
    if exists (select 1 from unnest(pts) where x > image_width or y > image_height) then
      raise exception '部屋の頂点が図面の外にあります' using errcode = '23514';
    end if;
    -- VOLATILE + READ COMMITTED。必ず図面のロック取得とは別の文で最新の範囲を読む。
    if exists (
      select 1 from public.rooms r
      where r.site_id = candidate.site_id and r.plan_id = candidate.plan_id
        and r.plan_image_path = candidate.plan_image_path and r.id <> candidate.id
        and private.room_polygons_overlap(pts, private.room_points(r.vertices))
    ) then
      raise exception '他の部屋と範囲が重なっています' using errcode = '23514';
    end if;
  end loop;
  return null;
end;
$$;

revoke all on function private.check_room_overlaps() from public, anon, authenticated;
create trigger check_room_insert after insert on public.rooms
  referencing new table as new_rooms
  for each statement execute function private.check_room_overlaps();
create trigger check_room_update_30_validate after update on public.rooms
  referencing old table as old_rooms new table as new_rooms
  for each statement execute function private.check_room_overlaps();

-- 純粋な計算関数は呼び出し元の権限で実行する。トリガーからも呼べるようにする。
revoke all on function
  private.room_points(jsonb),
  private.room_cross(private.room_point, private.room_point, private.room_point),
  private.room_segment_relation(private.room_point, private.room_point, private.room_point, private.room_point),
  private.validate_room_polygon(jsonb, integer, integer),
  private.room_crossings(private.room_point[], numeric),
  private.room_polygons_overlap(private.room_point[], private.room_point[])
  from public, anon, authenticated;
grant execute on function
  private.room_points(jsonb),
  private.room_cross(private.room_point, private.room_point, private.room_point),
  private.room_segment_relation(private.room_point, private.room_point, private.room_point, private.room_point),
  private.validate_room_polygon(jsonb, integer, integer),
  private.room_crossings(private.room_point[], numeric),
  private.room_polygons_overlap(private.room_point[], private.room_point[])
  to authenticated;

-- 再設定だけが補正画像パスを変更できる。権限を持つ関数内で本人と所属を必ず確認する。
-- 通常編集と同じく、先に部屋を更新し、図面のロックと最終照合は共通トリガーに任せる。
create function private.reset_room_vertices(
  p_room_id uuid, p_expected_updated_at timestamptz, p_expected_image_path text, p_vertices jsonb
) returns setof public.rooms
language plpgsql volatile security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'ログインしてください' using errcode = '42501';
  end if;
  if p_vertices is null or p_expected_image_path is null then
    raise exception '確認した補正画像と頂点を指定してください' using errcode = '23514';
  end if;
  return query
    update public.rooms as r
       set vertices = p_vertices, plan_image_path = p_expected_image_path
     where r.id = p_room_id and r.updated_at = p_expected_updated_at
       and r.site_id in (select private.my_site_ids())
       and r.plan_image_path <> p_expected_image_path
       and exists (
         select 1 from public.plans p
         where p.site_id = r.site_id and p.id = r.plan_id and p.image_path = p_expected_image_path
       )
    returning r.*;
end;
$$;
revoke all on function private.reset_room_vertices(uuid, timestamptz, text, jsonb) from public, anon, authenticated;
grant execute on function private.reset_room_vertices(uuid, timestamptz, text, jsonb) to authenticated;

create function public.reset_room_vertices(
  p_room_id uuid, p_expected_updated_at timestamptz, p_expected_image_path text, p_vertices jsonb
) returns setof public.rooms
language sql volatile security invoker set search_path = '' as $$
  select * from private.reset_room_vertices($1, $2, $3, $4)
$$;
revoke all on function public.reset_room_vertices(uuid, timestamptz, text, jsonb) from public, anon, authenticated;
grant execute on function public.reset_room_vertices(uuid, timestamptz, text, jsonb) to authenticated;

-- PR①で登録済みの範囲も検査する。不整合があればデータを変更せず、適用を止める。
do $$
declare
  item record;
begin
  for item in
    select r.*, p.width, p.height, p.image_path
    from public.rooms r join public.plans p on p.id = r.plan_id and p.site_id = r.site_id
  loop
    -- 旧画像の寸法は残っていないため、要再設定の範囲は形状のみ検査する。
    perform private.validate_room_polygon(
      item.vertices,
      case when item.plan_image_path = item.image_path then item.width end,
      case when item.plan_image_path = item.image_path then item.height end
    );
  end loop;

  if exists (
    select 1
    from public.rooms a
    join public.plans p on p.site_id = a.site_id and p.id = a.plan_id and p.image_path = a.plan_image_path
    join public.rooms b on b.site_id = a.site_id and b.plan_id = a.plan_id
      and b.plan_image_path = a.plan_image_path and b.id > a.id
    where private.room_polygons_overlap(private.room_points(a.vertices), private.room_points(b.vertices))
  ) then
    raise exception '既存の部屋の範囲が重複しています。適用前に確認してください' using errcode = '23514';
  end if;
end;
$$;
