-- Trinity / Raghav Capital — remote app gates (optional; align column names with your existing `app_config` table).
-- The React Native app reads: GET /rest/v1/app_config?select=*&limit=1 (anon key).
-- Parser accepts snake_case OR camelCase; nested version block may live in a `config` jsonb column instead of top-level columns.

create table if not exists public.app_config (
  id uuid primary key default gen_random_uuid(),
  latest_version text not null default '',
  min_supported_version text not null default '',
  force_update boolean not null default false,
  update_url text not null default '',
  maintenance jsonb not null default '{}'::jsonb,
  under_development jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.app_config enable row level security;

-- Allow mobile app (anon) to read the latest row
create policy "app_config_select_anon"
  on public.app_config
  for select
  to anon
  using (true);

-- Optional: restrict to service role for writes
-- insert / update via Supabase SQL editor or service role only.
