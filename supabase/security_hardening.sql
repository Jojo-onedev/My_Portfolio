-- Security hardening for the shop (point 2: sécurité et conformité)
--
-- Run this once in the Supabase SQL editor. It is idempotent.
--
-- Context
-- -------
-- The publishable/anon key is shipped to the browser, so anything the `anon`
-- role can SELECT is effectively public. Before this migration the
-- `settings_public_read` policy allowed the anon role to read EVERY row of
-- public.settings, including:
--
--   shop_orders            -> buyer names, emails, payment references
--   shop_products          -> private access links
--   shop_access_revocations
--   shop_webhook_events
--   security_*             -> admin login events, IPs, blocks, 2FA challenges
--   admin_*                -> admin audit log, 2FA configuration
--
-- Fix: keep public reads for harmless settings, but hide every private key.
-- All shop/settings access from the app already goes through the Vercel API
-- routes with the service role key, which bypasses RLS.

alter table public.settings enable row level security;
alter table public.projects enable row level security;
alter table public.skills enable row level security;
alter table public.testimonials enable row level security;
alter table public.analytics enable row level security;
alter table public.admin_users enable row level security;

-- Sensitive shop, security and admin rows must never be readable with the
-- anon/publishable key. This policy mirrors the explicit allowlist used by
-- /api/settings (api/_publicSettings.js): any new public setting must be
-- added to both lists on purpose.
drop policy if exists settings_public_read on public.settings;
create policy settings_public_read on public.settings
  for select to anon, authenticated
  using (
    key in (
      'about_certificates',
      'about_certifications',
      'about_description',
      'about_education',
      'about_experience',
      'about_page_bio',
      'about_title',
      'contact_email',
      'contact_phone',
      'contact_whatsapp',
      'footer_copyright',
      'hero_clients',
      'hero_experience',
      'hero_projects',
      'hero_subtitle',
      'seo_description',
      'show_about',
      'show_contact',
      'show_hero',
      'show_projects',
      'show_skills',
      'show_testimonials',
      'site_title'
    )
  );

-- The anon role only ever needs read access; writes stay with the service role.
revoke insert, update, delete on public.settings from anon, authenticated;
revoke insert, update, delete on public.projects from anon, authenticated;
revoke insert, update, delete on public.skills from anon, authenticated;
revoke insert, update, delete on public.testimonials from anon, authenticated;
revoke insert, update, delete on public.analytics from anon, authenticated;

grant select on public.settings to anon, authenticated;
grant select on public.projects to anon, authenticated;
grant select on public.skills to anon, authenticated;
grant select on public.testimonials to anon, authenticated;

-- Verify the leak is closed:
--   select key from public.settings where key like 'shop\_%';  -- as anon: 0 rows
-- With the publishable key, this must return nothing:
--   GET /rest/v1/settings?key=like.shop_*&select=key
