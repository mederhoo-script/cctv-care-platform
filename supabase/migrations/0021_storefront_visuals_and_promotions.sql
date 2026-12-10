-- Public seasonal campaign settings are deliberately limited to non-secret content.
drop policy if exists "Public read storefront settings" on public.site_settings;
create policy "Public read storefront settings" on public.site_settings
  for select to anon, authenticated
  using (key in ('brand','navigation','homepage','business','storefront','seo','promotion'));
