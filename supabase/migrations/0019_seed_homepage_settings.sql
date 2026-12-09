-- Seed editable homepage defaults for the administrator content editor.
insert into public.site_settings(key,value) values
  ('homepage', '{"eyebrow":"Surveillance technology & professional services","title":"Your Trusted Partner for Smarter Security Solutions","description":"From the right surveillance equipment to professional installation and ongoing support, CCTV Care helps homes and businesses make confident security decisions.","primary_cta":"Shop surveillance products","secondary_cta":"Request an assessment"}'::jsonb)
on conflict (key) do nothing;
