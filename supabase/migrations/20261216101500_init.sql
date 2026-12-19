create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.team_members (
  team_id uuid not null references public.teams (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null check (btrim(display_name) <> ''),
  role text not null default 'member' check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  primary key (team_id, user_id)
);

create table public.team_invites (
  code uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now()
);

create table public.sites (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete restrict,
  name text not null check (btrim(name) <> ''),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.sites (id) on delete restrict,
  name text not null check (btrim(name) <> ''),
  floor text not null check (btrim(floor) <> ''),
  original_image_path text not null,
  image_path text not null,
  width integer not null check (width > 0),
  height integer not null check (height > 0),
  corners jsonb not null
    check (jsonb_typeof(corners) = 'array' and jsonb_array_length(corners) = 4),
  cal_a_x double precision,
  cal_a_y double precision,
  cal_a_x_mm double precision,
  cal_a_y_mm double precision,
  cal_b_x double precision,
  cal_b_y double precision,
  cal_b_x_mm double precision,
  cal_b_y_mm double precision,
  north_deg double precision not null default 0
    check (north_deg >= 0 and north_deg < 360),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (site_id, id),
  constraint plans_calibration_all_or_none check (
    num_nonnulls(cal_a_x, cal_a_y, cal_a_x_mm, cal_a_y_mm,
                 cal_b_x, cal_b_y, cal_b_x_mm, cal_b_y_mm) in (0, 8)
  ),
  constraint plans_calibration_distinct check (
    cal_a_x is null
    or ((cal_a_x <> cal_b_x or cal_a_y <> cal_b_y)
        and (cal_a_x_mm <> cal_b_x_mm or cal_a_y_mm <> cal_b_y_mm))
  )
);

create table public.shot_points (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null,
  plan_id uuid not null,
  name text not null check (btrim(name) <> ''),
  x double precision not null check (x >= 0),
  y double precision not null check (y >= 0),
  planned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (site_id, id),
  foreign key (site_id, plan_id)
    references public.plans (site_id, id) on delete cascade
);

create table public.photos (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.sites (id) on delete restrict,
  shot_point_id uuid,
  image_path text not null,
  thumb_path text not null,
  direction_deg double precision
    check (direction_deg >= 0 and direction_deg < 360),
  direction_source text
    check (direction_source in ('exif', 'compass', 'manual')),
  taken_at timestamptz not null,
  photographer text not null default '',
  label text
    check (label in ('配筋検査', '型枠検査', '設備', '仕上げ', '是正', 'その他')),
  memo text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (site_id, id),
  foreign key (site_id, shot_point_id)
    references public.shot_points (site_id, id) on delete restrict,
  constraint photos_direction_pair check (
    (direction_deg is null) = (direction_source is null)
  )
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.sites (id) on delete restrict,
  title text not null check (btrim(title) <> ''),
  author text not null default '',
  report_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (site_id, id)
);

create table public.report_photos (
  report_id uuid not null,
  photo_id uuid not null,
  site_id uuid not null,
  position integer not null check (position >= 0),
  created_at timestamptz not null default now(),
  primary key (report_id, photo_id),
  -- 並べ替えの途中で番号が重なってもよいよう、確認を処理の最後に行う
  unique (report_id, position) deferrable initially deferred,
  foreign key (site_id, report_id)
    references public.reports (site_id, id) on delete cascade,
  foreign key (site_id, photo_id)
    references public.photos (site_id, id) on delete cascade
);

-- 検索と外部キーのためのインデックス
create index team_members_user_idx on public.team_members (user_id);
create index team_invites_team_idx on public.team_invites (team_id);
create index sites_team_idx on public.sites (team_id);
create index shot_points_plan_idx on public.shot_points (site_id, plan_id);
create index photos_shot_point_idx on public.photos (site_id, shot_point_id);
create index photos_taken_at_idx on public.photos (site_id, taken_at);
create index report_photos_photo_idx on public.report_photos (site_id, photo_id);
create index report_photos_report_idx on public.report_photos (site_id, report_id);

-- updated_at の自動更新
create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_updated_at before update on public.teams
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.sites
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.plans
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.shot_points
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.photos
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.reports
  for each row execute function public.set_updated_at();

-- アクセス権限の判定。APIから直接呼べないよう、別のスキーマに置く
create schema private;
grant usage on schema private to authenticated;

create function private.my_team_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select team_id from public.team_members where user_id = auth.uid();
$$;

create function private.my_owned_team_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select team_id from public.team_members
  where user_id = auth.uid() and role = 'owner';
$$;

create function private.my_site_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select s.id from public.sites s
  join public.team_members m on m.team_id = s.team_id
  where m.user_id = auth.uid();
$$;

revoke all on all functions in schema private from public;
grant execute on all functions in schema private to authenticated;

-- チームを作る、チームに入る
create function public.create_team(team_name text, member_name text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  new_team_id uuid;
begin
  if auth.uid() is null then
    raise exception 'login required';
  end if;
  insert into public.teams (name) values (team_name)
    returning id into new_team_id;
  insert into public.team_members (team_id, user_id, display_name, role)
    values (new_team_id, auth.uid(), member_name, 'owner');
  return new_team_id;
end;
$$;

create function public.join_team(invite_code uuid, member_name text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  target_team_id uuid;
begin
  if auth.uid() is null then
    raise exception 'login required';
  end if;
  select i.team_id into target_team_id from public.team_invites i
    where i.code = invite_code and i.expires_at > now();
  if target_team_id is null then
    raise exception 'invalid or expired invite';
  end if;
  insert into public.team_members (team_id, user_id, display_name)
    values (target_team_id, auth.uid(), member_name)
    on conflict (team_id, user_id) do nothing;
  return target_team_id;
end;
$$;

revoke all on function public.create_team(text, text) from public, anon;
revoke all on function public.join_team(uuid, text) from public, anon;
grant execute on function public.create_team(text, text) to authenticated;
grant execute on function public.join_team(uuid, text) to authenticated;

-- テーブルの権限。初期設定の権限をいったん外し、必要なものだけ付ける
revoke all on public.teams, public.team_members, public.team_invites,
  public.sites, public.plans, public.shot_points, public.photos,
  public.reports, public.report_photos
  from anon, authenticated;

grant select, update (name) on public.teams to authenticated;
grant select, update (display_name), delete on public.team_members
  to authenticated;
grant select, insert (team_id), delete on public.team_invites
  to authenticated;
grant select, insert, update (name), delete on public.sites
  to authenticated;
grant select, insert, update, delete on public.plans, public.shot_points,
  public.photos, public.reports, public.report_photos
  to authenticated;

alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.team_invites enable row level security;
alter table public.sites enable row level security;
alter table public.plans enable row level security;
alter table public.shot_points enable row level security;
alter table public.photos enable row level security;
alter table public.reports enable row level security;
alter table public.report_photos enable row level security;

create policy "members read" on public.teams
  for select to authenticated
  using (id in (select private.my_team_ids()));
create policy "owner updates" on public.teams
  for update to authenticated
  using (id in (select private.my_owned_team_ids()))
  with check (id in (select private.my_owned_team_ids()));

create policy "members read" on public.team_members
  for select to authenticated
  using (team_id in (select private.my_team_ids()));
create policy "update own name" on public.team_members
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "leave or removed by owner" on public.team_members
  for delete to authenticated
  using (
    role = 'member'
    and (user_id = (select auth.uid())
         or team_id in (select private.my_owned_team_ids()))
  );

create policy "owner manages" on public.team_invites
  for all to authenticated
  using (team_id in (select private.my_owned_team_ids()))
  with check (team_id in (select private.my_owned_team_ids()));

create policy "team only" on public.sites
  for all to authenticated
  using (team_id in (select private.my_team_ids()))
  with check (team_id in (select private.my_team_ids()));
create policy "team only" on public.plans
  for all to authenticated
  using (site_id in (select private.my_site_ids()))
  with check (site_id in (select private.my_site_ids()));
create policy "team only" on public.shot_points
  for all to authenticated
  using (site_id in (select private.my_site_ids()))
  with check (site_id in (select private.my_site_ids()));
create policy "team only" on public.photos
  for all to authenticated
  using (site_id in (select private.my_site_ids()))
  with check (site_id in (select private.my_site_ids()));
create policy "team only" on public.reports
  for all to authenticated
  using (site_id in (select private.my_site_ids()))
  with check (site_id in (select private.my_site_ids()));
create policy "team only" on public.report_photos
  for all to authenticated
  using (site_id in (select private.my_site_ids()))
  with check (site_id in (select private.my_site_ids()));

-- 画像の保存先
insert into storage.buckets (id, name, public)
values ('plans', 'plans', false), ('photos', 'photos', false);

create policy "team files" on storage.objects
  for all to authenticated
  using (
    bucket_id in ('plans', 'photos')
    and split_part(name, '/', 1)
      in (select s.id::text from private.my_site_ids() as s (id))
  )
  with check (
    bucket_id in ('plans', 'photos')
    and split_part(name, '/', 1)
      in (select s.id::text from private.my_site_ids() as s (id))
  );
