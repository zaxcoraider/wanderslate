-- saved walks

-- The walk a traveller is still planning (stop order, pinned ends, removed places), saved as they edit so it
-- survives closing the tab and opens on My trips later. Written only by the server route, which checks the stops
-- come from the trip's own scouted list.
alter table public.diaries
  add column walk jsonb check (pg_column_size(walk) <= 65536);
