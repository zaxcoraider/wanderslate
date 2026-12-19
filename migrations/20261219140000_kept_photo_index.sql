-- Deleting a photo clears scenes.kept_photo_id; an index keeps that from scanning every scene.
create index if not exists scenes_kept_photo_id_idx on public.scenes (kept_photo_id);
