-- Three more story styles: adventure, comedy, sci-fi (2026-12-13).
alter table public.diaries drop constraint diaries_style_check;
alter table public.diaries add constraint diaries_style_check
  check (style in ('heist', 'romance', 'mystery', 'adventure', 'comedy', 'scifi'));
