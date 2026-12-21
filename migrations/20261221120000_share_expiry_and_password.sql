-- share expiry and password

-- Share links can end on their own (1, 7 or 30 days) and can need a password.
-- The expiry sits on the diary (owners may read it). The password hash sits in a server-only table, so not
-- even the owner's own browser can read it. Changing or turning off sharing replaces both.
alter table public.diaries
  add column share_expires_at timestamptz;

create table public.share_locks (
  diary_id  uuid primary key references public.diaries (id) on delete cascade,
  pass_hash text not null check (char_length(pass_hash) <= 200)
);
alter table public.share_locks enable row level security;
revoke all on public.share_locks from anon, authenticated;

-- Wrong-password tries per visitor (salted daily hash of the address) per link per day, so a password
-- can't be guessed by brute force. Server only, like guest_passes.
create table public.share_unlock_tries (
  key   text not null,
  day   date not null default current_date,
  tries integer not null default 0,
  primary key (key, day)
);
alter table public.share_unlock_tries enable row level security;
revoke all on public.share_unlock_tries from anon, authenticated;

create function public.take_share_try(p_key text) returns integer
language sql
set search_path = ''
as $$
  insert into public.share_unlock_tries as t (key, day, tries)
  values (p_key, current_date, 1)
  on conflict (key, day) do update set tries = t.tries + 1
  returning tries;
$$;
revoke all on function public.take_share_try(text) from public, anon, authenticated;
