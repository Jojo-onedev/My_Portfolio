-- Portfolio schema for Supabase (PostgreSQL)
-- Aligned with the tables already present in the project.
-- Run in the Supabase SQL editor; every statement is idempotent.
--
-- Writes go through the Vercel API routes (api/) using
-- SUPABASE_SERVICE_ROLE_KEY, which bypasses RLS. The policies below allow
-- public SELECT only, so the publishable/anon key can never write.

-- ---------------------------------------------------------------- projects
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  legacy_id bigint,
  title text not null,
  description text,
  image_url text,
  image_path text,
  link text,
  category text,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------------ skills
create table if not exists public.skills (
  id uuid primary key default gen_random_uuid(),
  legacy_id bigint,
  name text not null,
  level text,
  category text,
  color text default 'text-primary',
  bg text default 'bg-primary/5',
  border text default 'hover:border-primary/40',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------ testimonials
create table if not exists public.testimonials (
  id uuid primary key default gen_random_uuid(),
  legacy_id bigint,
  name text not null,
  role text,
  quote text not null,
  avatar_url text,
  avatar_path text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- settings
create table if not exists public.settings (
  key text primary key,
  value text
);

-- --------------------------------------------------------------- analytics
create table if not exists public.analytics (
  id uuid primary key default gen_random_uuid(),
  page_path text not null,
  visitor_id text,
  user_agent text,
  referrer text,
  country text,
  city text,
  timestamp timestamptz not null default now()
);

-- ------------------------------------------------------------------ indexes
create index if not exists projects_created_at_idx on public.projects (created_at desc);
create index if not exists skills_sort_order_idx on public.skills (sort_order asc);
create index if not exists testimonials_created_at_idx on public.testimonials (created_at desc);
create index if not exists analytics_timestamp_idx on public.analytics (timestamp desc);
create index if not exists analytics_page_path_idx on public.analytics (page_path);
create index if not exists analytics_country_idx on public.analytics (country);
create index if not exists analytics_referrer_idx on public.analytics (referrer);

-- --------------------------------------------------------------------- RLS
alter table public.projects enable row level security;
alter table public.skills enable row level security;
alter table public.testimonials enable row level security;
alter table public.settings enable row level security;
alter table public.analytics enable row level security;

drop policy if exists projects_public_read on public.projects;
create policy projects_public_read on public.projects
  for select to anon, authenticated using (true);

drop policy if exists skills_public_read on public.skills;
create policy skills_public_read on public.skills
  for select to anon, authenticated using (true);

drop policy if exists testimonials_public_read on public.testimonials;
create policy testimonials_public_read on public.testimonials
  for select to anon, authenticated using (true);

drop policy if exists settings_public_read on public.settings;
create policy settings_public_read on public.settings
  for select to anon, authenticated
  using (left(key, 5) <> 'shop_');

-- analytics has no anon policy: reads and writes go through the service role.
--
-- Sensitive shop rows (orders, private access links, revocations, webhook
-- events) are stored as `shop_*` keys in public.settings and must never be
-- readable with the public key. See supabase/security_hardening.sql.

grant select on public.projects to anon, authenticated;
grant select on public.skills to anon, authenticated;
grant select on public.testimonials to anon, authenticated;
grant select on public.settings to anon, authenticated;

-- ------------------------------------------------------------- seed settings
insert into public.settings (key, value) values
  ('site_title', 'Jonathan BATIONO'),
  ('contact_email', 'bationojonathan5@gmail.com')
on conflict (key) do nothing;

-- --------------------------------------------------------------- admin users
-- Login uses Supabase Auth (email + password). Only accounts whose user id
-- exists in admin_users are allowed to administer the site.
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text,
  created_at timestamptz not null default now()
);

-- The application reads admin_users with the service role only.
alter table public.admin_users enable row level security;

-- Grant yourself access (replace the values):
--   1. Supabase > Authentication > Users > Add user (email + password).
--   2. Copy the new user's id.
--   3. Run:
-- insert into public.admin_users (user_id, email)
-- values ('00000000-0000-0000-0000-000000000000', 'vous@exemple.com')
-- on conflict (user_id) do nothing;
