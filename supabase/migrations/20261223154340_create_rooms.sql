-- 図面上の部屋。写真との対応と枚数は撮影地点から求める（spec.md 2章、8章）
create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null,
  plan_id uuid not null,
  name text not null,
  vertices jsonb not null,
  -- 範囲を描いたときの補正画像。再補正で plans.image_path が変わっても追従させない
  plan_image_path text not null check (btrim(plan_image_path) <> ''),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (site_id, plan_id)
    references public.plans (site_id, id) on delete cascade,
  -- 前後の空白（タブ、改行、全角空白など）を取り除いてから登録する
  constraint rooms_name_trimmed check (
    name <> '' and name !~ U&'^[[:space:]\00A0\3000]|[[:space:]\00A0\3000]$'
  ),
  unique (plan_id, name),
  constraint rooms_vertices_array check (
    case when jsonb_typeof(vertices) = 'array' then jsonb_array_length(vertices) >= 3
         else false end
  )
);

create index rooms_plan_idx on public.rooms (site_id, plan_id);

create trigger set_updated_at before update on public.rooms
  for each row execute function public.set_updated_at();

-- 配列の検査後、呼び出し元の権限で図面を確認する。再補正との競合を防ぐため、
-- 範囲の保存が終わるまで図面の行を共有ロックする。部屋同士の重なりの検査は別途必要。
create function private.check_room_vertices() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  image_width integer;
  image_height integer;
  vertex jsonb;
begin
  select p.width, p.height into image_width, image_height
    from public.plans p
    where p.site_id = new.site_id and p.id = new.plan_id
      and p.image_path = new.plan_image_path
    for share;
  if not found then
    raise exception '図面または補正画像が一致しません。図面を読み込み直してください'
      using errcode = '23514';
  end if;

  for vertex in select value from jsonb_array_elements(new.vertices) loop
    if jsonb_typeof(vertex -> 'x') is distinct from 'number'
       or jsonb_typeof(vertex -> 'y') is distinct from 'number'
       or vertex <> jsonb_build_object('x', vertex -> 'x', 'y', vertex -> 'y') then
      raise exception '部屋の頂点には数値の x と y だけを指定してください'
        using errcode = '23514';
    end if;
    if (vertex ->> 'x')::numeric not between 0 and image_width
       or (vertex ->> 'y')::numeric not between 0 and image_height then
      raise exception '部屋の頂点が図面の外にあります' using errcode = '23514';
    end if;
  end loop;

  if exists (
    select 1 from jsonb_array_elements(new.vertices)
    group by value having count(*) > 1
  ) then
    raise exception '部屋の頂点が重複しています' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function private.check_room_vertices() from public, anon, authenticated;
create trigger check_room_vertices
  after insert or update of vertices, plan_image_path, site_id, plan_id on public.rooms
  for each row execute function private.check_room_vertices();

alter table public.rooms enable row level security;
revoke all on public.rooms from public, anon, authenticated;
grant select, delete,
  insert (site_id, plan_id, name, vertices, plan_image_path),
  update (name, vertices)
  on public.rooms to authenticated;

create policy "team only" on public.rooms
  for all to authenticated
  using (site_id in (select private.my_site_ids()))
  with check (site_id in (select private.my_site_ids()));
