alter table public.memberships add constraint memberships_user_profile_fk foreign key (user_id) references public.profiles(id) on delete cascade;
create index if not exists week_ticks_family_week on public.week_ticks (family_id, week_start);
create index if not exists weeks_family_start on public.weeks (family_id, week_start desc);
