-- Car Discipline Championship schema foundation.
-- cd_ prefixes isolate this application from existing legacy tables and data.
create extension if not exists pgcrypto;
do $$ begin create type public.cd_role as enum ('admin','driver','parent'); exception when duplicate_object then null; end $$;
do $$ begin create type public.cd_entry_kind as enum ('reward','deduction'); exception when duplicate_object then null; end $$;

create table if not exists public.cd_profiles(user_id uuid primary key references auth.users(id) on delete cascade,full_name text not null,role public.cd_role not null,phone_e164 text,is_active boolean not null default true,created_at timestamptz not null default now());
create table if not exists public.cd_routes(id uuid primary key default gen_random_uuid(),route_name text not null,driver_user_id uuid references public.cd_profiles(user_id) on delete set null,is_active boolean not null default true,created_at timestamptz not null default now());
create table if not exists public.cd_students(id uuid primary key default gen_random_uuid(),admission_code text unique,full_name text not null,class_name text,route_id uuid references public.cd_routes(id) on delete set null,assigned_seat text,is_active boolean not null default true,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table if not exists public.cd_parent_student_links(parent_user_id uuid not null references public.cd_profiles(user_id) on delete cascade,student_id uuid not null references public.cd_students(id) on delete cascade,relationship text,primary key(parent_user_id,student_id));
create table if not exists public.cd_weeks(id uuid primary key default gen_random_uuid(),starts_on date not null unique,ends_on date not null,is_published boolean not null default false,published_at timestamptz,published_by uuid references public.cd_profiles(user_id),check(ends_on=starts_on+6),check(extract(isodow from starts_on)=1));
create table if not exists public.cd_conduct_entries(id uuid primary key default gen_random_uuid(),student_id uuid not null references public.cd_students(id) on delete cascade,week_id uuid not null references public.cd_weeks(id) on delete cascade,kind public.cd_entry_kind not null,category text not null,marks integer not null check(marks between 1 and 20),explanation text not null check(char_length(explanation) between 3 and 500),journey text not null check(journey in ('morning','evening')),recorded_by uuid not null references public.cd_profiles(user_id),created_at timestamptz not null default now());
create table if not exists public.cd_weekly_scores(week_id uuid not null references public.cd_weeks(id) on delete cascade,student_id uuid not null references public.cd_students(id) on delete cascade,score integer not null default 100 check(score between 0 and 100),feedback text,updated_at timestamptz not null default now(),primary key(week_id,student_id));
create table if not exists public.cd_fee_ledger(id uuid primary key default gen_random_uuid(),student_id uuid not null references public.cd_students(id) on delete cascade,entry_type text not null check(entry_type in ('charge','payment','adjustment')),amount_paise bigint not null check(amount_paise>0),description text not null,reference text,recorded_by uuid not null references public.cd_profiles(user_id),created_at timestamptz not null default now());
create table if not exists public.cd_week_publications(id uuid primary key default gen_random_uuid(),week_id uuid not null references public.cd_weeks(id) on delete cascade,route_id uuid not null references public.cd_routes(id) on delete cascade,published_by uuid not null references public.cd_profiles(user_id),published_at timestamptz not null default now(),unique(week_id,route_id));
create table if not exists public.cd_notifications(id uuid primary key default gen_random_uuid(),parent_user_id uuid not null references public.cd_profiles(user_id) on delete cascade,week_id uuid not null references public.cd_weeks(id) on delete cascade,route_id uuid references public.cd_routes(id) on delete cascade,status text not null default 'queued' check(status in ('queued','sent','failed')),destination_masked text,provider_message_id text,error_message text,created_at timestamptz not null default now(),unique(parent_user_id,week_id,route_id));
create table if not exists public.cd_audit_log(id bigint generated always as identity primary key,actor_user_id uuid references public.cd_profiles(user_id) on delete set null,action text not null,record_table text not null,record_id text,before_data jsonb,after_data jsonb,created_at timestamptz not null default now());

create index if not exists cd_students_route_idx on public.cd_students(route_id,is_active);
create index if not exists cd_conduct_week_student_idx on public.cd_conduct_entries(week_id,student_id,created_at desc);
create index if not exists cd_fee_student_idx on public.cd_fee_ledger(student_id,created_at desc);

create schema if not exists cd_private;
revoke all on schema cd_private from public,anon;
grant usage on schema cd_private to authenticated;
create or replace function cd_private.current_role() returns public.cd_role language sql stable security definer set search_path='' as $$ select p.role from public.cd_profiles p where p.user_id=(select auth.uid()) and p.is_active $$;
create or replace function cd_private.is_admin() returns boolean language sql stable security definer set search_path='' as $$ select coalesce(cd_private.current_role()='admin'::public.cd_role,false) $$;
create or replace function cd_private.is_linked_parent(target_student uuid) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.cd_parent_student_links l join public.cd_profiles p on p.user_id=l.parent_user_id where l.parent_user_id=(select auth.uid()) and l.student_id=target_student and p.role='parent' and p.is_active) $$;
create or replace function cd_private.is_assigned_driver(target_route uuid) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.cd_routes r join public.cd_profiles p on p.user_id=r.driver_user_id where r.id=target_route and r.driver_user_id=(select auth.uid()) and r.is_active and p.role='driver' and p.is_active) $$;
create or replace function cd_private.is_published_week(target_week uuid,target_student uuid) returns boolean language sql stable security definer set search_path='' as $$ select (select auth.uid()) is not null and exists(select 1 from public.cd_weeks w join public.cd_students s on s.id=target_student where w.id=target_week and (w.is_published or exists(select 1 from public.cd_week_publications wp where wp.week_id=w.id and wp.route_id=s.route_id))) $$;
-- Create a 100-mark starting score for every active student in every new week.
create or replace function cd_private.seed_scores_for_week() returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into public.cd_weekly_scores(week_id,student_id,score)
  select new.id,s.id,100 from public.cd_students s where s.is_active
  on conflict(week_id,student_id) do nothing;
  return new;
end $$;
create or replace function cd_private.seed_scores_for_student() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.is_active then
    insert into public.cd_weekly_scores(week_id,student_id,score)
    select w.id,new.id,100 from public.cd_weeks w
    on conflict(week_id,student_id) do nothing;
  end if;
  return new;
end $$;
revoke all on function cd_private.seed_scores_for_week() from public,anon,authenticated;
revoke all on function cd_private.seed_scores_for_student() from public,anon,authenticated;
drop trigger if exists cd_seed_scores_after_week on public.cd_weeks;
create trigger cd_seed_scores_after_week after insert on public.cd_weeks for each row execute function cd_private.seed_scores_for_week();
drop trigger if exists cd_seed_scores_after_student on public.cd_students;
create trigger cd_seed_scores_after_student after insert or update of is_active on public.cd_students for each row execute function cd_private.seed_scores_for_student();

-- Queue one notice per linked parent and published route; a family with children on two routes gets both route updates.
create or replace function cd_private.enqueue_weekly_notifications() returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into public.cd_notifications(parent_user_id,week_id,route_id,status)
  select distinct l.parent_user_id,new.week_id,new.route_id,'queued'
  from public.cd_parent_student_links l
  join public.cd_profiles p on p.user_id=l.parent_user_id
  join public.cd_students s on s.id=l.student_id
  where s.route_id=new.route_id and p.role='parent' and p.is_active and s.is_active
  on conflict(parent_user_id,week_id,route_id) do nothing;
  return new;
end $$;
revoke all on function cd_private.enqueue_weekly_notifications() from public,anon,authenticated;
drop trigger if exists cd_queue_parent_notice_after_publish on public.cd_weeks;
drop trigger if exists cd_queue_parent_notice_after_route_publish on public.cd_week_publications;
create trigger cd_queue_parent_notice_after_route_publish after insert on public.cd_week_publications for each row execute function cd_private.enqueue_weekly_notifications();

revoke all on function cd_private.current_role() from public,anon;
revoke all on function cd_private.is_admin() from public,anon;
revoke all on function cd_private.is_linked_parent(uuid) from public,anon;
revoke all on function cd_private.is_assigned_driver(uuid) from public,anon;
revoke all on function cd_private.is_published_week(uuid,uuid) from public,anon;
grant execute on function cd_private.current_role() to authenticated;
grant execute on function cd_private.is_admin() to authenticated;
grant execute on function cd_private.is_linked_parent(uuid) to authenticated;
grant execute on function cd_private.is_assigned_driver(uuid) to authenticated;
grant execute on function cd_private.is_published_week(uuid,uuid) to authenticated;

create or replace function cd_private.refresh_score(target_week uuid,target_student uuid) returns void language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from public.cd_students s where s.id=target_student) then return; end if;
  insert into public.cd_weekly_scores(week_id,student_id,score,updated_at)
  select target_week,target_student,greatest(0,least(100,100+coalesce(sum(case when e.kind='reward' then e.marks else -e.marks end),0))),now()
  from public.cd_conduct_entries e
  where e.week_id=target_week and e.student_id=target_student
  on conflict(week_id,student_id) do update set score=excluded.score,updated_at=now();
  if not found then
    insert into public.cd_weekly_scores(week_id,student_id,score,updated_at)
    values(target_week,target_student,100,now())
    on conflict(week_id,student_id) do update set score=100,updated_at=now();
  end if;
end $$;
create or replace function cd_private.recalculate_score() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op='DELETE' then
    perform cd_private.refresh_score(old.week_id,old.student_id);
    return old;
  elsif tg_op='UPDATE' then
    perform cd_private.refresh_score(old.week_id,old.student_id);
    perform cd_private.refresh_score(new.week_id,new.student_id);
    return new;
  else
    perform cd_private.refresh_score(new.week_id,new.student_id);
    return new;
  end if;
end $$;
revoke all on function cd_private.refresh_score(uuid,uuid) from public,anon,authenticated;
revoke all on function cd_private.recalculate_score() from public,anon,authenticated;
drop trigger if exists cd_recalculate_score_after_entry on public.cd_conduct_entries;
create trigger cd_recalculate_score_after_entry after insert or update or delete on public.cd_conduct_entries for each row execute function cd_private.recalculate_score();
alter table public.cd_profiles enable row level security;
alter table public.cd_routes enable row level security;
alter table public.cd_students enable row level security;
alter table public.cd_parent_student_links enable row level security;
alter table public.cd_weeks enable row level security;
alter table public.cd_week_publications enable row level security;
alter table public.cd_conduct_entries enable row level security;
alter table public.cd_weekly_scores enable row level security;
alter table public.cd_fee_ledger enable row level security;
alter table public.cd_notifications enable row level security;
alter table public.cd_audit_log enable row level security;

revoke all on public.cd_profiles,public.cd_routes,public.cd_students,public.cd_parent_student_links,public.cd_weeks,public.cd_week_publications,public.cd_conduct_entries,public.cd_weekly_scores,public.cd_fee_ledger,public.cd_notifications,public.cd_audit_log from anon,public;
grant select,insert,update,delete on public.cd_profiles,public.cd_routes,public.cd_students,public.cd_parent_student_links,public.cd_weeks,public.cd_week_publications,public.cd_conduct_entries,public.cd_weekly_scores,public.cd_fee_ledger,public.cd_notifications,public.cd_audit_log to authenticated;

create policy cd_profiles_self_read on public.cd_profiles for select to authenticated using(user_id=auth.uid() or cd_private.is_admin());
create policy cd_profiles_admin_write on public.cd_profiles for all to authenticated using(cd_private.is_admin()) with check(cd_private.is_admin());
create policy cd_routes_admin_all on public.cd_routes for all to authenticated using(cd_private.is_admin()) with check(cd_private.is_admin());
create policy cd_routes_driver_read on public.cd_routes for select to authenticated using(cd_private.is_assigned_driver(id));
create policy cd_students_admin_all on public.cd_students for all to authenticated using(cd_private.is_admin()) with check(cd_private.is_admin());
create policy cd_students_parent_read on public.cd_students for select to authenticated using(cd_private.is_linked_parent(id));
create policy cd_students_driver_read on public.cd_students for select to authenticated using(cd_private.is_assigned_driver(route_id));
create policy cd_parent_links_admin_all on public.cd_parent_student_links for all to authenticated using(cd_private.is_admin()) with check(cd_private.is_admin());
create policy cd_parent_links_parent_read on public.cd_parent_student_links for select to authenticated using(parent_user_id=auth.uid() and cd_private.current_role()='parent');
create policy cd_weeks_admin_all on public.cd_weeks for all to authenticated using(cd_private.is_admin()) with check(cd_private.is_admin());
create policy cd_weeks_driver_read on public.cd_weeks for select to authenticated using(exists(select 1 from public.cd_weekly_scores ws join public.cd_students s on s.id=ws.student_id where ws.week_id=id and cd_private.is_assigned_driver(s.route_id)));
create policy cd_week_publications_admin_all on public.cd_week_publications for all to authenticated using(cd_private.is_admin()) with check(cd_private.is_admin());
create policy cd_week_publications_driver_insert on public.cd_week_publications for insert to authenticated with check(published_by=auth.uid() and cd_private.is_assigned_driver(route_id) and exists(select 1 from public.cd_weeks w where w.id=week_id) and exists(select 1 from public.cd_students s where s.route_id=cd_week_publications.route_id and s.is_active));
create policy cd_week_publications_driver_read on public.cd_week_publications for select to authenticated using(cd_private.is_assigned_driver(route_id));
create policy cd_week_publications_parent_read on public.cd_week_publications for select to authenticated using(exists(select 1 from public.cd_parent_student_links l join public.cd_students s on s.id=l.student_id where l.parent_user_id=auth.uid() and s.route_id=cd_week_publications.route_id));
create policy cd_weeks_parent_read on public.cd_weeks for select to authenticated using(is_published or exists(select 1 from public.cd_parent_student_links l join public.cd_students s on s.id=l.student_id join public.cd_week_publications wp on wp.week_id=cd_weeks.id and wp.route_id=s.route_id where l.parent_user_id=auth.uid()));
create policy cd_entries_admin_all on public.cd_conduct_entries for all to authenticated using(cd_private.is_admin()) with check(cd_private.is_admin());
create policy cd_entries_driver_insert on public.cd_conduct_entries for insert to authenticated with check(cd_private.current_role()='driver' and exists(select 1 from public.cd_students s where s.id=student_id and cd_private.is_assigned_driver(s.route_id) and not exists(select 1 from public.cd_week_publications wp where wp.week_id=cd_conduct_entries.week_id and wp.route_id=s.route_id)));
create policy cd_entries_parent_read on public.cd_conduct_entries for select to authenticated using(cd_private.is_published_week(week_id,student_id) and cd_private.is_linked_parent(student_id));
create policy cd_entries_driver_read on public.cd_conduct_entries for select to authenticated using(exists(select 1 from public.cd_students s where s.id=student_id and cd_private.is_assigned_driver(s.route_id)));
create policy cd_scores_admin_all on public.cd_weekly_scores for all to authenticated using(cd_private.is_admin()) with check(cd_private.is_admin());
create policy cd_scores_parent_read on public.cd_weekly_scores for select to authenticated using(cd_private.is_published_week(week_id,student_id) and cd_private.is_linked_parent(student_id));
create policy cd_scores_driver_read on public.cd_weekly_scores for select to authenticated using(exists(select 1 from public.cd_students s where s.id=student_id and cd_private.is_assigned_driver(s.route_id)));
create policy cd_fees_admin_all on public.cd_fee_ledger for all to authenticated using(cd_private.is_admin()) with check(cd_private.is_admin());
create policy cd_fees_parent_read on public.cd_fee_ledger for select to authenticated using(cd_private.is_linked_parent(student_id));
create policy cd_notifications_parent_read on public.cd_notifications for select to authenticated using(parent_user_id=auth.uid());
create policy cd_notifications_admin_all on public.cd_notifications for all to authenticated using(cd_private.is_admin()) with check(cd_private.is_admin());
create policy cd_audit_admin_read on public.cd_audit_log for select to authenticated using(cd_private.is_admin());
create policy cd_audit_admin_insert on public.cd_audit_log for insert to authenticated with check(cd_private.is_admin());

comment on schema cd_private is 'Private authorization helpers for Car Discipline. Keep it out of the PostgREST exposed schema.';
comment on table public.cd_profiles is 'Portal profiles for the Car Discipline Championship application; create the first admin through a trusted server-side process.';
