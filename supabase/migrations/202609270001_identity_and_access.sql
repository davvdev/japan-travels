create extension if not exists citext with schema extensions;

create type public.app_role as enum ('admin', 'visitor');
create type public.access_status as enum ('active', 'revoked');
create type public.invitation_status as enum (
  'pending',
  'accepted',
  'revoked',
  'expired'
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email extensions.citext not null unique,
  display_name text,
  role public.app_role not null default 'visitor',
  access_status public.access_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_email_not_blank check (length(trim(email::text)) > 3)
);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  email extensions.citext not null unique,
  auth_user_id uuid unique references auth.users (id) on delete set null,
  status public.invitation_status not null default 'pending',
  invited_by uuid references public.profiles (id) on delete set null,
  sent_at timestamptz,
  accepted_at timestamptz,
  revoked_at timestamptz,
  send_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint invitations_email_not_blank check (length(trim(email::text)) > 3),
  constraint invitations_send_count_nonnegative check (send_count >= 0)
);

create table public.subscriptions (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  enabled boolean not null default false,
  subscribed_at timestamptz,
  unsubscribed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint subscriptions_state_timestamps check (
    (enabled and subscribed_at is not null)
    or (not enabled)
  )
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger invitations_set_updated_at
before update on public.invitations
for each row execute function public.set_updated_at();

create trigger subscriptions_set_updated_at
before update on public.subscriptions
for each row execute function public.set_updated_at();

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is null then
    raise exception 'Japan Travels accounts require an email address';
  end if;

  insert into public.profiles (id, email)
  values (new.id, lower(trim(new.email))::extensions.citext)
  on conflict (id) do update
    set email = excluded.email;

  insert into public.subscriptions (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  update public.invitations
  set auth_user_id = new.id
  where email = lower(trim(new.email))::extensions.citext
    and status = 'pending';

  return new;
end;
$$;

create trigger on_auth_user_created
after insert or update of email on auth.users
for each row execute function public.handle_new_auth_user();

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and access_status = 'active'
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
      and access_status = 'active'
  );
$$;

revoke all on function public.is_active_user() from public;
revoke all on function public.is_admin() from public;
grant execute on function public.is_active_user() to authenticated;
grant execute on function public.is_admin() to authenticated;

alter table public.profiles enable row level security;
alter table public.invitations enable row level security;
alter table public.subscriptions enable row level security;

create policy "active users can read their profile"
on public.profiles
for select
to authenticated
using (
  (id = auth.uid() and access_status = 'active')
  or public.is_admin()
);

create policy "administrators can read invitations"
on public.invitations
for select
to authenticated
using (public.is_admin());

create policy "active users can read their subscription"
on public.subscriptions
for select
to authenticated
using (
  (user_id = auth.uid() and public.is_active_user())
  or public.is_admin()
);

revoke all on public.profiles from anon, authenticated;
revoke all on public.invitations from anon, authenticated;
revoke all on public.subscriptions from anon, authenticated;

grant select on public.profiles to authenticated;
grant select on public.invitations to authenticated;
grant select on public.subscriptions to authenticated;

-- Secret-key clients run as service_role. BYPASSRLS does not imply ordinary
-- table privileges when automatic exposure is disabled, so grant only the
-- server role the mutation access used by trusted application code.
grant all on public.profiles to service_role;
grant all on public.invitations to service_role;
grant all on public.subscriptions to service_role;
grant execute on function public.is_active_user() to service_role;
grant execute on function public.is_admin() to service_role;

insert into storage.buckets (id, name, public, file_size_limit)
values
  ('media-originals', 'media-originals', false, 52428800),
  ('media-display', 'media-display', false, 52428800)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit;

comment on table public.profiles is
  'Server-controlled identity, role, and access state for each Auth user.';
comment on table public.invitations is
  'Audit record for administrator-issued personal invitations; Auth owns tokens.';
comment on table public.subscriptions is
  'Publication-email preference, deliberately separate from site access.';
