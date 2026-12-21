-- usage reservations and trip busy claims

-- Limits that hold under simultaneous requests. Before, each request counted today's usage and recorded its
-- own only after the AI call, so several at once could all pass. Now a request reserves its slot first, in one
-- locked step per user and kind. A reservation is "pending" until the call is recorded; one that never is (the
-- call failed) stops counting after 3 minutes, so a failure doesn't use up the person's day.
alter table public.usage_events
  add column pending boolean not null default false;

create function public.reserve_usage(p_user text, p_kind text, p_limit integer) returns bigint
language plpgsql
set search_path = ''
as $$
declare
  used integer;
  rid bigint;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user || ':' || p_kind, 0));
  select count(*) into used
  from public.usage_events
  where user_id = p_user
    and kind = p_kind
    and created_at >= now() - interval '24 hours'
    and (not pending or created_at >= now() - interval '3 minutes');
  if used >= p_limit then
    return null;
  end if;
  insert into public.usage_events (user_id, kind, cost_estimate, pending)
  values (p_user, p_kind, 0, true)
  returning id into rid;
  return rid;
end;
$$;
revoke all on function public.reserve_usage(text, text, integer) from public, anon, authenticated;

-- One heavy job per trip at a time (writing the script, making the storybook), so two tabs or a double tap
-- never pay for the same AI work twice. The claim ends on its own if a server dies mid-job.
alter table public.diaries
  add column busy_until timestamptz;

create function public.claim_diary(p_id uuid, p_user text, p_seconds integer) returns boolean
language sql
set search_path = ''
as $$
  with claimed as (
    update public.diaries
    set busy_until = now() + make_interval(secs => p_seconds)
    where id = p_id and user_id = p_user and (busy_until is null or busy_until < now())
    returning 1
  )
  select exists (select 1 from claimed);
$$;
revoke all on function public.claim_diary(uuid, text, integer) from public, anon, authenticated;
