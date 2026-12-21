-- favourite trips

-- A traveller can star storybooks they love; My trips shows them first in their own filter. Set only through the
-- server route (it checks ownership), so no client update grant.
alter table public.diaries add column favorite boolean not null default false;
