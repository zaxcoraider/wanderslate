-- create core tables
-- Wanderslate data model (docs/architecture.md section 4).
-- Every user-owned table: owner column = text default auth.uid(), RLS on, owner-only policies.
-- Server-only tables (ai_cache, app_settings) get RLS with no policies and no grants:
-- only the server (admin SDK) reads and writes them.

-- ── profiles ─────────────────────────────────────────────────────────────
create table public.profiles (
  id           text primary key default auth.uid() references auth."user"(id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  created_at   timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "profiles_select_own" on public.profiles for select
  to authenticated using ((select auth.uid()) = id);
create policy "profiles_insert_own" on public.profiles for insert
  to authenticated with check ((select auth.uid()) = id);
create policy "profiles_update_own" on public.profiles for update
  to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
grant select, insert, update on public.profiles to authenticated;

-- ── diaries ──────────────────────────────────────────────────────────────
create table public.diaries (
  id              uuid primary key default gen_random_uuid(),
  user_id         text not null default auth.uid() references auth."user"(id) on delete cascade,
  title           text not null check (char_length(title) between 1 and 120),
  place_name      text not null check (char_length(place_name) between 1 and 200),
  place_lat       double precision check (place_lat between -90 and 90),
  place_lng       double precision check (place_lng between -180 and 180),
  style           text not null check (style in ('heist', 'romance', 'mystery')),
  scene_count     smallint not null default 6 check (scene_count between 3 and 10),
  status          text not null default 'draft' check (status in ('draft', 'shooting', 'assembled')),
  cover_photo_key text,
  cover_quote     text check (char_length(cover_quote) <= 300),
  share_token     text unique,
  is_public       boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index diaries_user_id_idx on public.diaries (user_id);
alter table public.diaries enable row level security;
create policy "diaries_select_own" on public.diaries for select
  to authenticated using ((select auth.uid()) = user_id);
create policy "diaries_insert_own" on public.diaries for insert
  to authenticated with check ((select auth.uid()) = user_id);
create policy "diaries_update_own" on public.diaries for update
  to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "diaries_delete_own" on public.diaries for delete
  to authenticated using ((select auth.uid()) = user_id);
-- Sharing (share_token, is_public) is set only by the server route, never by the client,
-- so clients get column-level insert/update grants that leave those two out.
grant select, delete on public.diaries to authenticated;
grant insert (title, place_name, place_lat, place_lng, style, scene_count)
  on public.diaries to authenticated;
grant update (title, place_name, place_lat, place_lng, style, scene_count, status,
              cover_photo_key, cover_quote, updated_at)
  on public.diaries to authenticated;

-- ── scenes (one shot card each) ──────────────────────────────────────────
create table public.scenes (
  id            uuid primary key default gen_random_uuid(),
  diary_id      uuid not null references public.diaries(id) on delete cascade,
  user_id       text not null default auth.uid() references auth."user"(id) on delete cascade,
  order_index   smallint not null check (order_index >= 0),
  landmark_name text not null,
  landmark_lat  double precision,
  landmark_lng  double precision,
  place_id      text,
  scene_title   text not null,
  story_beat    text,
  pose          text,
  angle         text,
  expression    text,
  prop          text,
  dialogue      text,
  status        text not null default 'todo' check (status in ('todo', 'shot', 'approved')),
  created_at    timestamptz not null default now(),
  unique (diary_id, order_index)
);
create index scenes_user_id_idx on public.scenes (user_id);
create index scenes_diary_id_idx on public.scenes (diary_id);
alter table public.scenes enable row level security;
create policy "scenes_select_own" on public.scenes for select
  to authenticated using ((select auth.uid()) = user_id);
create policy "scenes_insert_own" on public.scenes for insert
  to authenticated with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.diaries d where d.id = diary_id and d.user_id = (select auth.uid()))
  );
create policy "scenes_update_own" on public.scenes for update
  to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "scenes_delete_own" on public.scenes for delete
  to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.scenes to authenticated;

-- ── photos ───────────────────────────────────────────────────────────────
create table public.photos (
  id            uuid primary key default gen_random_uuid(),
  scene_id      uuid not null references public.scenes(id) on delete cascade,
  user_id       text not null default auth.uid() references auth."user"(id) on delete cascade,
  s3_key        text not null,
  width         integer check (width > 0),
  height        integer check (height > 0),
  exif_stripped boolean not null default false,
  created_at    timestamptz not null default now()
);
create index photos_user_id_idx on public.photos (user_id);
create index photos_scene_id_idx on public.photos (scene_id);
alter table public.photos enable row level security;
create policy "photos_select_own" on public.photos for select
  to authenticated using ((select auth.uid()) = user_id);
create policy "photos_insert_own" on public.photos for insert
  to authenticated with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.scenes s where s.id = scene_id and s.user_id = (select auth.uid()))
  );
create policy "photos_delete_own" on public.photos for delete
  to authenticated using ((select auth.uid()) = user_id);
grant select, insert, delete on public.photos to authenticated;

-- ── director_notes (written by the server after the vision check) ────────
create table public.director_notes (
  id          uuid primary key default gen_random_uuid(),
  photo_id    uuid not null references public.photos(id) on delete cascade,
  user_id     text not null references auth."user"(id) on delete cascade,
  verdict     text not null check (verdict in ('approve', 'retake')),
  note        text not null check (char_length(note) <= 400),
  checks_json jsonb not null default '{}'::jsonb,
  model_id    text not null,
  created_at  timestamptz not null default now()
);
create index director_notes_user_id_idx on public.director_notes (user_id);
create index director_notes_photo_id_idx on public.director_notes (photo_id);
alter table public.director_notes enable row level security;
create policy "director_notes_select_own" on public.director_notes for select
  to authenticated using ((select auth.uid()) = user_id);
grant select on public.director_notes to authenticated;

-- ── pages (assembled diary pages) ────────────────────────────────────────
create table public.pages (
  id           uuid primary key default gen_random_uuid(),
  diary_id     uuid not null references public.diaries(id) on delete cascade,
  user_id      text not null default auth.uid() references auth."user"(id) on delete cascade,
  order_index  smallint not null check (order_index >= 0),
  kind         text not null check (kind in ('cover', 'chapter', 'scene', 'map', 'end')),
  layout       text not null,
  content_json jsonb not null default '{}'::jsonb,
  art_key      text,
  unique (diary_id, order_index)
);
create index pages_user_id_idx on public.pages (user_id);
create index pages_diary_id_idx on public.pages (diary_id);
alter table public.pages enable row level security;
create policy "pages_select_own" on public.pages for select
  to authenticated using ((select auth.uid()) = user_id);
create policy "pages_insert_own" on public.pages for insert
  to authenticated with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.diaries d where d.id = diary_id and d.user_id = (select auth.uid()))
  );
create policy "pages_update_own" on public.pages for update
  to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "pages_delete_own" on public.pages for delete
  to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.pages to authenticated;

-- ── usage_events (written by the server; users may read their own) ──────
create table public.usage_events (
  id            bigint generated always as identity primary key,
  user_id       text not null references auth."user"(id) on delete cascade,
  kind          text not null check (kind in ('story', 'note', 'art', 'assemble')),
  cost_estimate numeric(10, 6) not null default 0,
  created_at    timestamptz not null default now()
);
create index usage_events_user_day_idx on public.usage_events (user_id, kind, created_at);
alter table public.usage_events enable row level security;
create policy "usage_events_select_own" on public.usage_events for select
  to authenticated using ((select auth.uid()) = user_id);
grant select on public.usage_events to authenticated;

-- ── ai_cache (server only) ───────────────────────────────────────────────
create table public.ai_cache (
  hash          text primary key,
  kind          text not null,
  response_json jsonb not null,
  model_id      text not null,
  created_at    timestamptz not null default now()
);
alter table public.ai_cache enable row level security;
revoke all on public.ai_cache from anon, authenticated;

-- ── app_settings (server only) ───────────────────────────────────────────
create table public.app_settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;
insert into public.app_settings (key, value) values ('ai_enabled', 'true'::jsonb);
