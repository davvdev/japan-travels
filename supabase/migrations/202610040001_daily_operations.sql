-- Server-only daily queue/health work. Never expose content or contact details.
create table public.operations_runs (
  run_day date primary key,
  claimed_at timestamptz not null default now(),
  finished_at timestamptz,
  state text not null default 'processing' check (state in ('processing', 'ok', 'warning')),
  summary jsonb not null default '{}'::jsonb
);
alter table public.operations_runs enable row level security;
revoke all on public.operations_runs from public, anon, authenticated;
grant select, insert, update, delete on public.operations_runs to service_role;

create function public.claim_operations_run()
returns boolean language plpgsql security definer set search_path = '' as $$
declare claimed date;
begin
  delete from public.operations_runs
  where run_day < (now() at time zone 'UTC')::date - 90;
  insert into public.operations_runs (run_day)
  values ((now() at time zone 'UTC')::date)
  on conflict (run_day) do update
    set claimed_at = now(), summary = '{}'::jsonb
    where operations_runs.finished_at is null
      and operations_runs.claimed_at < now() - interval '10 minutes'
  returning run_day into claimed;
  return claimed is not null;
end;
$$;
revoke all on function public.claim_operations_run() from public, anon, authenticated;
grant execute on function public.claim_operations_run() to service_role;

create function public.operations_metrics()
returns jsonb language sql security definer set search_path = '' as $$
  select jsonb_build_object(
    'databaseBytes', pg_database_size(current_database()),
    'storageBytes', (select coalesce(sum(case
      when metadata->>'size' ~ '^[0-9]+$' then (metadata->>'size')::bigint
      else 0 end), 0) from storage.objects),
    'cleanupPending', (select count(*) from public.media_ingests
      where state = 'cleanup_pending' and updated_at < now() - interval '1 day'),
    'failedEmails', (select count(*) from public.email_deliveries
      where state = 'failed' and updated_at >= now() - interval '2 days'),
    'dueEmails', (select count(*) from public.email_deliveries
      where (state in ('pending', 'retry') and next_attempt_at <= now())
        or (state = 'processing' and claimed_at < now() - interval '10 minutes'))
  );
$$;
revoke all on function public.operations_metrics() from public, anon, authenticated;
grant execute on function public.operations_metrics() to service_role;

comment on table public.operations_runs is
  'Daily server-only lease and aggregate operational results; no user content or contacts.';
