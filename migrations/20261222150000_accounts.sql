-- optional accounts: guest trips move to an email account

-- A guest who adds an email keeps every trip. The rows change owner in one step; photo files keep their old
-- names (photos/<guest id>/...), so this table remembers which guest folders now belong to which account.
-- Server only: RLS on, no policies, no grants.
create table public.account_links (
  guest_id   text primary key,
  user_id    text not null references auth."user"(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index account_links_user_id_idx on public.account_links (user_id);
alter table public.account_links enable row level security;
revoke all on public.account_links from anon, authenticated;

-- Moves everything a guest owns to an account, all or nothing, and returns how many trips moved. The server
-- calls it only after checking both sign-ins. Today's usage moves too, so adding an email never resets a limit.
create function public.claim_guest(p_guest text, p_user text) returns integer
language plpgsql
set search_path = ''
as $$
declare
  moved integer;
begin
  if p_guest = p_user then
    return 0;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('claim:' || p_guest, 0));
  insert into public.account_links (guest_id, user_id) values (p_guest, p_user) on conflict (guest_id) do nothing;
  if not exists (select 1 from public.account_links where guest_id = p_guest and user_id = p_user) then
    raise exception 'guest already claimed';
  end if;
  update public.diaries set user_id = p_user where user_id = p_guest;
  get diagnostics moved = row_count;
  update public.scenes set user_id = p_user where user_id = p_guest;
  update public.photos set user_id = p_user where user_id = p_guest;
  update public.director_notes set user_id = p_user where user_id = p_guest;
  update public.pages set user_id = p_user where user_id = p_guest;
  update public.usage_events set user_id = p_user where user_id = p_guest;
  return moved;
end;
$$;
revoke all on function public.claim_guest(text, text) from public, anon, authenticated;
