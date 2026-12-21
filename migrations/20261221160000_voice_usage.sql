-- voice usage

-- Trailer narration (Amazon Polly) is metered like the other AI calls: its own daily limit, and its cost counts
-- toward the shared monthly cap.
alter table public.usage_events drop constraint usage_events_kind_check;
alter table public.usage_events add constraint usage_events_kind_check
  check (kind in ('story','note','art','assemble','search','scout','voice'));
