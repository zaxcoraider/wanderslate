-- Extra shots (2026-12-19): besides its takes, a scene can hold up to 4 extra photos.
-- 'take' = a try at the shot card (the latest one is the scene's main photo, the director reviews it).
-- 'extra' = a bonus snapshot shown as a small strip on the storybook page. No director's note.
alter table public.photos add column kind text not null default 'take' check (kind in ('take', 'extra'));
create index photos_scene_kind_idx on public.photos (scene_id, kind, created_at);
