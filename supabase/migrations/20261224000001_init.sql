-- TokenTrim database schema
-- Versioned SQL migration for Supabase PostgreSQL

create extension if not exists pgcrypto;

-- 1. Public shareable reports (strictly ZERO lead PII)
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  public_slug text not null unique,
  created_at timestamptz not null default now(),
  workload_data jsonb not null,
  result_data jsonb not null,
  assumptions jsonb not null default '[]'::jsonb,
  pricing_version text not null,
  schema_version text not null default '1.0.0',
  constraint reports_slug_format check (public_slug ~ '^[a-zA-Z0-9_-]{6,64}$')
);

create index if not exists idx_reports_created_at on public.reports (created_at desc);

-- 2. Private leads (NEVER exposed publicly)
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  report_id uuid references public.reports(id) on delete set null,
  email text not null,
  company_name text,
  role text,
  spend_band text,
  lead_type text not null check (lead_type in ('consultation_interest', 'report_email', 'price_drop_alert')),
  email_delivery_status text not null default 'pending' check (email_delivery_status in ('pending', 'sent', 'failed', 'not_configured')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint leads_unique_report_email_type unique (report_id, email, lead_type)
);

create index if not exists idx_leads_created_at on public.leads (created_at desc);
create index if not exists idx_leads_email on public.leads (lower(email));

-- 3. Distributed per-IP rate limiting
create table if not exists public.rate_limits (
  identifier_hash text not null,
  endpoint text not null,
  window_start timestamptz not null,
  request_count integer not null default 0,
  primary key (identifier_hash, endpoint, window_start)
);

create index if not exists idx_rate_limits_window_start on public.rate_limits (window_start);

-- 4. Shared daily LLM spend tracking (enforces hard $5/day cap atomically)
create table if not exists public.llm_usage (
  usage_date date primary key,
  reserved_cost numeric(12, 6) not null default 0 check (reserved_cost >= 0),
  actual_cost numeric(12, 6) not null default 0 check (actual_cost >= 0),
  request_count integer not null default 0 check (request_count >= 0),
  updated_at timestamptz not null default now()
);

-- Enable Row Level Security on ALL tables.
-- No anon/authenticated policies are created for leads, rate_limits, or llm_usage:
-- only the server-side service role key can read/write them.
alter table public.reports enable row level security;
alter table public.leads enable row level security;
alter table public.rate_limits enable row level security;
alter table public.llm_usage enable row level security;

-- Atomic rate limiter RPC (fixed window)
create or replace function public.check_and_increment_rate_limit(
  p_identifier_hash text,
  p_endpoint text,
  p_max_requests integer,
  p_window_seconds integer
)
returns table (allowed boolean, current_count integer, reset_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_window_start timestamptz;
  v_count integer;
begin
  v_window_start := to_timestamp(
    floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds
  );

  insert into public.rate_limits (identifier_hash, endpoint, window_start, request_count)
  values (p_identifier_hash, p_endpoint, v_window_start, 1)
  on conflict (identifier_hash, endpoint, window_start)
  do update set request_count = public.rate_limits.request_count + 1
  returning request_count into v_count;

  -- Opportunistic cleanup of expired windows older than 24h
  delete from public.rate_limits
  where window_start < now() - interval '24 hours';

  return query select
    (v_count <= p_max_requests),
    v_count,
    v_window_start + make_interval(secs => p_window_seconds);
end;
$$;

-- Atomic daily LLM budget reservation RPC (prevents concurrent overspend)
create or replace function public.reserve_llm_budget(
  p_usage_date date,
  p_reserve_usd numeric,
  p_daily_limit_usd numeric
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.llm_usage%rowtype;
begin
  if p_reserve_usd <= 0 or p_daily_limit_usd <= 0 then
    return false;
  end if;

  insert into public.llm_usage (usage_date, reserved_cost, actual_cost, request_count, updated_at)
  values (p_usage_date, 0, 0, 0, now())
  on conflict (usage_date) do nothing;

  -- Row-level lock serializes concurrent reservations for the same UTC day
  select * into v_row
  from public.llm_usage
  where usage_date = p_usage_date
  for update;

  if (v_row.reserved_cost + v_row.actual_cost + p_reserve_usd) > p_daily_limit_usd then
    return false;
  end if;

  update public.llm_usage
  set
    reserved_cost = reserved_cost + p_reserve_usd,
    request_count = request_count + 1,
    updated_at = now()
  where usage_date = p_usage_date;

  return true;
end;
$$;

-- Atomic reconciliation RPC (moves reserved worst-case amount to actual reported cost)
create or replace function public.reconcile_llm_budget(
  p_usage_date date,
  p_reserved_usd numeric,
  p_actual_usd numeric
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.llm_usage
  set
    reserved_cost = greatest(0, reserved_cost - greatest(0, p_reserved_usd)),
    actual_cost = actual_cost + greatest(0, p_actual_usd),
    updated_at = now()
  where usage_date = p_usage_date;
end;
$$;

-- Restrict table and RPC execution strictly to service_role
-- (required when Supabase's "Grant API access to new tables automatically" is disabled)
grant usage on schema public to service_role;
grant select, insert, update, delete on table public.reports to service_role;
grant select, insert, update, delete on table public.leads to service_role;
grant select, insert, update, delete on table public.rate_limits to service_role;
grant select, insert, update, delete on table public.llm_usage to service_role;

revoke all on function public.check_and_increment_rate_limit(text, text, integer, integer) from public, anon, authenticated;
revoke all on function public.reserve_llm_budget(date, numeric, numeric) from public, anon, authenticated;
revoke all on function public.reconcile_llm_budget(date, numeric, numeric) from public, anon, authenticated;
grant execute on function public.check_and_increment_rate_limit(text, text, integer, integer) to service_role;
grant execute on function public.reserve_llm_budget(date, numeric, numeric) to service_role;
grant execute on function public.reconcile_llm_budget(date, numeric, numeric) to service_role;
