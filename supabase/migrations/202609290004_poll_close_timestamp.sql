alter table public.polls
drop constraint polls_closing_order;

alter table public.polls
add constraint polls_closing_order check (
  closes_at is null or closes_at >= opens_at
);

comment on constraint polls_closing_order on public.polls is
  'Scheduled closing follows opening; an immediate manual close may share the opening transaction timestamp.';
