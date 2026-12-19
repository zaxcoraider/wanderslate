-- trip planner and kept takes


-- Existing trips start with the same quick setup. Only the server can save scouted places.
alter table public.diaries
  add column preferences jsonb check (pg_column_size(preferences) <= 4096),
  add column scout jsonb;
grant insert (preferences) on public.diaries to authenticated;

-- Choosing a photo belongs to the owner, independently of the latest upload.
alter table public.scenes
  add column kept_photo_id uuid references public.photos(id) on delete set null,
  add column original_card jsonb;
-- Books so far used each scene's latest take, kept or not. Carry that over for every scene with a take,
-- so no existing or shared storybook loses a photo when this ships.
update public.scenes s set kept_photo_id = (
  select p.id from public.photos p
  where p.scene_id = s.id and p.user_id = s.user_id and p.kind = 'take'
  order by p.created_at desc, p.id desc limit 1
) where exists (
  select 1 from public.photos p where p.scene_id = s.id and p.user_id = s.user_id and p.kind = 'take'
);

-- Clients read scene data, but must go through the validated routes to select photos or write pages.
revoke update, insert on public.scenes from authenticated;
grant insert (diary_id, order_index, landmark_name, landmark_lat, landmark_lng, place_id,
              scene_title, story_beat, pose, angle, expression, prop, dialogue)
  on public.scenes to authenticated;
revoke insert, delete on public.photos from authenticated;
revoke insert, update, delete on public.pages from authenticated;

-- Replace a whole book in one transaction. Failed writes leave the previous edition intact.
create function public.save_storybook(p_owner text, p_trip uuid, p_pages jsonb, p_cover text)
returns boolean language plpgsql set search_path = '' as $$
begin
  perform 1 from public.diaries where id = p_trip and user_id = p_owner for update;
  if not found or coalesce(jsonb_array_length(p_pages),0) = 0 then return false; end if;
  delete from public.pages where diary_id = p_trip and user_id = p_owner;
  insert into public.pages (diary_id, user_id, order_index, kind, layout, content_json)
    select p_trip, p_owner, ord - 1, item->>'kind', coalesce(item->>'layout',item->>'kind'), item
    from jsonb_array_elements(p_pages) with ordinality as t(item,ord);
  update public.diaries set status = 'assembled', cover_photo_key = p_cover, updated_at = now()
    where id = p_trip and user_id = p_owner;
  return true;
end;
$$;
revoke all on function public.save_storybook(text,uuid,jsonb,text) from public, anon, authenticated;
grant execute on function public.save_storybook(text,uuid,jsonb,text) to service_role;

-- Meter scouting and autocomplete independently of script generation.
alter table public.usage_events drop constraint usage_events_kind_check;
alter table public.usage_events add constraint usage_events_kind_check
  check (kind in ('story','note','art','assemble','search','scout'));
create function public.trip_spend(p_since timestamptz)
returns numeric language sql stable set search_path = '' as $$
  select coalesce(sum(cost_estimate),0) from public.usage_events
  where kind <> 'art' and created_at >= p_since;
$$;
revoke all on function public.trip_spend(timestamptz) from public, anon, authenticated;
grant execute on function public.trip_spend(timestamptz) to service_role;
