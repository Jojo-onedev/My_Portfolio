-- Optional analytics aggregation for the admin dashboard.
--
-- Without this function, /api/analytics/stats falls back to paginated reads of
-- the `analytics` table (accurate up to 50 000 visits). Installing this RPC
-- lets PostgreSQL aggregate every visit in one round-trip, with no row limit.
--
-- Run this once in the Supabase SQL editor. It is idempotent and only
-- executable by the service role (the Vercel API).

create or replace function public.dashboard_analytics_summary(
  p_start timestamptz,
  p_end timestamptz,
  p_previous_start timestamptz,
  p_site_host text default ''
)
returns jsonb
language sql
stable
as $$
  with base as (
    select
      page_path,
      visitor_id,
      country,
      city,
      referrer,
      user_agent,
      timestamp
    from public.analytics
    where timestamp <= p_end
      and page_path not like '/admin%'
  ),
  current_period as (
    select * from base
    where timestamp >= p_start and timestamp <= p_end
  ),
  previous_period as (
    select * from base
    where timestamp >= p_previous_start and timestamp < p_start
  ),
  daily as (
    select
      to_char(timestamp at time zone 'UTC', 'YYYY-MM-DD') as date,
      count(*)::bigint as visits,
      count(distinct nullif(btrim(visitor_id), ''))::bigint as unique_visitors
    from current_period
    group by 1
  ),
  page_rows as (
    select
      case
        when page_path in ('/', '/fr', '/en') then 'Accueil'
        else regexp_replace(
          regexp_replace(page_path, '^/(fr|en)(/|$)', ''),
          '^/+',
          ''
        )
      end as name,
      count(*)::bigint as value
    from current_period
    where coalesce(btrim(page_path), '') <> ''
    group by 1
  ),
  country_rows as (
    select btrim(country) as name, count(*)::bigint as value
    from current_period
    where btrim(coalesce(country, '')) <> ''
      and lower(btrim(country)) not in ('local', 'localhost', 'inconnu', 'unknown', 'n/a')
    group by 1
  ),
  city_rows as (
    select
      case
        when country_clean <> '' then city_clean || ' (' || country_clean || ')'
        else city_clean
      end as name,
      count(*)::bigint as value
    from (
      select
        btrim(city) as city_clean,
        case
          when lower(btrim(coalesce(country, ''))) in ('local', 'localhost', 'inconnu', 'unknown', 'n/a')
            then ''
          else btrim(country)
        end as country_clean
      from current_period
      where btrim(coalesce(city, '')) <> ''
        and lower(btrim(city)) not in ('local', 'localhost', 'inconnu', 'unknown', 'n/a')
    ) cities
    group by 1
  ),
  referrer_hosts as (
    select
      lower(
        regexp_replace(
          split_part(regexp_replace(btrim(referrer), '^https?://', '', 'i'), '/', 1),
          '^www\.',
          '',
          'i'
        )
      ) as name
    from current_period
    where coalesce(btrim(referrer), '') <> ''
  ),
  referrer_rows as (
    select name, count(*)::bigint as value
    from referrer_hosts
    where name <> ''
      and name not in ('localhost', '127.0.0.1', '0.0.0.0', '::1')
      and name <> lower(regexp_replace(btrim(coalesce(p_site_host, '')), '^www\.', '', 'i'))
    group by 1
  ),
  ua_classified as (
    select
      case
        when coalesce(btrim(user_agent), '') = '' then 'Inconnu'
        when user_agent ~* '(bot|crawler|spider|slurp|bingpreview|facebookexternalhit|headlesschrome|lighthouse|pagespeed|pingdom|uptime|monitoring|curl/|wget/|python-requests|node-fetch|axios/)' then 'Robot'
        when user_agent ~* '(ipad|tablet|playbook|silk|kindle)' then 'Tablette'
        when user_agent ~* 'android' and user_agent !~* 'mobile' then 'Tablette'
        when user_agent ~* '(mobi|iphone|ipod|windows phone|blackberry|opera mini|iemobile)' then 'Mobile'
        when user_agent ~* '(windows nt|macintosh|linux|x11|cros)' then 'Ordinateur'
        else 'Inconnu'
      end as device,
      case
        when coalesce(btrim(user_agent), '') = '' then 'Inconnu'
        when user_agent ~* 'edg(e|a|ios)?/' then 'Edge'
        when user_agent ~* '(opr/|opera/)' then 'Opera'
        when user_agent ~* 'samsungbrowser/' then 'Samsung Internet'
        when user_agent ~* 'electron/' then 'Electron'
        when user_agent ~* '(firefox/|fxios/)' then 'Firefox'
        when user_agent ~* '(chrome/|crios/|chromium/)' then 'Chrome'
        when user_agent ~* '(msie |trident/)' then 'Internet Explorer'
        when user_agent ~* 'safari/' then 'Safari'
        else 'Inconnu'
      end as browser,
      case
        when coalesce(btrim(user_agent), '') = '' then 'Inconnu'
        when user_agent ~* '(iphone|ipad|ipod)' then 'iOS'
        when user_agent ~* 'windows' then 'Windows'
        when user_agent ~* 'android' then 'Android'
        when user_agent ~* 'cros' then 'ChromeOS'
        when user_agent ~* '(macintosh|mac os x)' then 'macOS'
        when user_agent ~* '(linux|x11)' then 'Linux'
        else 'Inconnu'
      end as os
    from current_period
  ),
  device_rows as (
    select device as name, count(*)::bigint as value from ua_classified group by 1
  ),
  browser_rows as (
    select browser as name, count(*)::bigint as value from ua_classified group by 1
  ),
  os_rows as (
    select os as name, count(*)::bigint as value from ua_classified group by 1
  )
  select jsonb_build_object(
    'totalVisits', (select count(*)::bigint from base),
    'totalUniqueVisitors', (
      select count(distinct nullif(btrim(visitor_id), ''))::bigint from base
    ),
    'periodVisits', (select count(*)::bigint from current_period),
    'periodUniqueVisitors', (
      select count(distinct nullif(btrim(visitor_id), ''))::bigint from current_period
    ),
    'previousVisits', (select count(*)::bigint from previous_period),
    'previousUniqueVisitors', (
      select count(distinct nullif(btrim(visitor_id), ''))::bigint from previous_period
    ),
    'daily', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'date', date,
          'visits', visits,
          'uniqueVisitors', unique_visitors
        )
        order by date
      )
      from daily
    ), '[]'::jsonb),
    'pageViews', coalesce((
      select jsonb_agg(jsonb_build_object('name', name, 'value', value) order by value desc, name)
      from (select * from page_rows order by value desc, name limit 10) top_pages
    ), '[]'::jsonb),
    'topCountries', coalesce((
      select jsonb_agg(jsonb_build_object('name', name, 'value', value) order by value desc, name)
      from (select * from country_rows order by value desc, name limit 8) top_countries
    ), '[]'::jsonb),
    'topCities', coalesce((
      select jsonb_agg(jsonb_build_object('name', name, 'value', value) order by value desc, name)
      from (select * from city_rows order by value desc, name limit 8) top_cities
    ), '[]'::jsonb),
    'referrers', coalesce((
      select jsonb_agg(jsonb_build_object('name', name, 'value', value) order by value desc, name)
      from (select * from referrer_rows order by value desc, name limit 8) top_referrers
    ), '[]'::jsonb),
    'devices', coalesce((
      select jsonb_agg(jsonb_build_object('name', name, 'value', value) order by value desc, name)
      from (select * from device_rows order by value desc, name limit 8) top_devices
    ), '[]'::jsonb),
    'browsers', coalesce((
      select jsonb_agg(jsonb_build_object('name', name, 'value', value) order by value desc, name)
      from (select * from browser_rows order by value desc, name limit 8) top_browsers
    ), '[]'::jsonb),
    'operatingSystems', coalesce((
      select jsonb_agg(jsonb_build_object('name', name, 'value', value) order by value desc, name)
      from (select * from os_rows order by value desc, name limit 8) top_os
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.dashboard_analytics_summary(timestamptz, timestamptz, timestamptz, text) from public;
revoke all on function public.dashboard_analytics_summary(timestamptz, timestamptz, timestamptz, text) from anon;
revoke all on function public.dashboard_analytics_summary(timestamptz, timestamptz, timestamptz, text) from authenticated;
grant execute on function public.dashboard_analytics_summary(timestamptz, timestamptz, timestamptz, text) to service_role;
