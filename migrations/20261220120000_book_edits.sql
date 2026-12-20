-- book edits

-- The owner's own changes to their storybook (title, cover photo, captions, dialogue, memories, dedication,
-- ending, hidden scenes). Kept apart from the generated pages, so "Update storybook" never wipes them.
-- Only the validated server route writes it (no client update grant); owners can read it like the rest of the row.
alter table public.diaries
  add column book_edits jsonb check (pg_column_size(book_edits) <= 32768);
