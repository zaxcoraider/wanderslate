-- AI page art (covers, page frames, landmark stickers), shared by every trip that needs the same picture.
-- Art is places, objects and borders only (rules.md 1.2); it never holds anything personal,
-- so one Eiffel Tower sticker serves every user. Server only: RLS on, no policies, no grants.
create table public.art_assets (
  key         text primary key,
  kind        text not null check (kind in ('cover', 'page', 'sticker')),
  status      text not null default 'working' check (status in ('working', 'ready', 'failed')),
  s3_key      text,
  attempts    smallint not null default 0,
  cost        numeric(10, 6) not null default 0,
  model_id    text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
alter table public.art_assets enable row level security;
revoke all on public.art_assets from anon, authenticated;
