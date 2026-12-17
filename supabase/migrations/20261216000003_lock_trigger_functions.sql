revoke execute on function public.handle_new_user(), public.audit_membership(), public.log_week_saved(), public.touch_updated_at() from authenticated, anon, public;
comment on table public.community_posts is 'v2: no client access until community launches; server-side only.';
comment on table public.reminder_log is 'Server-side only (Saturday reminder function).';
