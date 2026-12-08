-- Prevent self-service role and trade-approval escalation.
create or replace function public.prevent_self_role_change()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if (select auth.uid()) is not null
     and (new.role is distinct from old.role or new.approval_status is distinct from old.approval_status)
     and public.current_user_role() is distinct from 'admin' then
    raise exception 'Role and trade approval changes require an administrator';
  end if;
  return new;
end;
$$;
drop trigger if exists prevent_self_role_change on public.profiles;
create trigger prevent_self_role_change before update on public.profiles
for each row execute procedure public.prevent_self_role_change();
