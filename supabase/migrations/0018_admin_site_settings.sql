-- Expand the existing settings store for the administrator configuration centre.
-- Only non-secret, public-facing settings are readable without admin privileges.
drop policy if exists "Public read brand settings" on public.site_settings;
create policy "Public read storefront settings" on public.site_settings
  for select to anon, authenticated
  using (key in ('brand','navigation','homepage','business','storefront','seo'));

insert into public.site_settings(key,value) values
  ('business', '{"name":"CCTV Care","tagline":"Making security smarter, more accessible and more reliable.","phone":"08052866049","whatsapp":"2348052866049","email":"","address":"","support_hours":""}'::jsonb),
  ('storefront', '{"currency":"NGN","show_prices":true,"allow_customer_registration":true,"quote_only_without_price":true}'::jsonb),
  ('seo', '{"title":"CCTV Care | Smarter Security Solutions","description":"Surveillance products, professional CCTV installation, security audits and ongoing support.","keywords":"CCTV, security cameras, installation, surveillance"}'::jsonb)
on conflict (key) do nothing;

comment on table public.site_settings is
  'Key/value configuration. Never store payment secrets, service-role keys, SMTP passwords or other credentials here.';
