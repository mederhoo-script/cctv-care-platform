-- The role helper returns NULL for anonymous requests; safe to execute in public-read RLS predicates.
grant execute on function public.current_user_role() to anon, authenticated;
