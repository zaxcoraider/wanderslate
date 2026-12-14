-- Guest passes: visitors use Wanderslate without signing up. The server makes a hidden guest account
-- per browser, and this table caps how many one connection can make per day, so nobody can mint
-- thousands of guests to drain the shared AI budget. Only a salted hash of the IP is kept, per day.
-- Server only: RLS on, no policies, no grants (like art_assets).
create table public.guest_passes (
  ip_hash  text not null,
  day      date not null default current_date,
  made     integer not null default 0,
  primary key (ip_hash, day)
);
alter table public.guest_passes enable row level security;
revoke all on public.guest_passes from anon, authenticated;

-- Counts one more pass for (ip_hash, today) and returns the new count, in one atomic statement.
-- Plain invoker function: only the server's service_role can reach the table anyway.
create function public.take_guest_pass(p_ip_hash text) returns integer
language sql
set search_path = ''
as $$
  insert into public.guest_passes as g (ip_hash, day, made)
  values (p_ip_hash, current_date, 1)
  on conflict (ip_hash, day) do update set made = g.made + 1
  returning made;
$$;
revoke all on function public.take_guest_pass(text) from public, anon, authenticated;
