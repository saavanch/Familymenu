-- members link themselves to a diner through an RPC (no direct update rights on diners)
drop policy if exists "members claim their own diner" on public.diners;
create or replace function public.claim_diner(p_family uuid, p_diner uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member(p_family) then raise exception 'not allowed'; end if;
  update public.diners set user_id = null where family_id = p_family and user_id = (select auth.uid());
  if p_diner is not null then
    update public.diners set user_id = (select auth.uid()) where id = p_diner and family_id = p_family and user_id is null;
    if not found then raise exception 'someone else is already linked to that person'; end if;
  end if;
end $$;
revoke execute on function public.claim_diner(uuid, uuid) from anon, public;
grant execute on function public.claim_diner(uuid, uuid) to authenticated;
