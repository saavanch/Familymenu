-- Each person can hide notifications (one, or all) without removing them for the rest of the family.
alter table public.notifications add column if not exists hidden_by uuid[] not null default '{}';
create or replace function public.hide_notifications(p_family uuid, p_ids uuid[] default null) returns void language sql security definer set search_path = '' as $$
  update public.notifications set hidden_by = array_append(hidden_by, auth.uid()), read_by = case when auth.uid() = any(read_by) then read_by else array_append(read_by, auth.uid()) end
  where family_id = p_family and public.is_member(p_family) and (user_id is null or user_id = auth.uid())
    and not (auth.uid() = any(hidden_by)) and (p_ids is null or id = any(p_ids)) $$;
revoke execute on function public.hide_notifications(uuid, uuid[]) from anon, public;
grant execute on function public.hide_notifications(uuid, uuid[]) to authenticated;
