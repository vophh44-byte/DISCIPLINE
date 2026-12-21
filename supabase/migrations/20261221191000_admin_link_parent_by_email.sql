create or replace function public.admin_link_parent_by_email(parent_email text, target_student_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare target_user_id uuid;
begin
  if coalesce((select auth.jwt())->'app_metadata'->>'role','') <> 'admin' then raise exception 'Administrator access required'; end if;
  select u.id into target_user_id from auth.users u join public.profiles p on p.id=u.id
  where lower(u.email)=lower(trim(parent_email)) and p.role='parent' and p.is_active=true;
  if target_user_id is null then raise exception 'No active parent account found for that email'; end if;
  if not exists(select 1 from public.students s where s.id=target_student_id and s.is_active=true) then raise exception 'Active student not found'; end if;
  insert into public.parent_student_links(parent_user_id,student_id) values(target_user_id,target_student_id)
  on conflict(parent_user_id,student_id) do nothing;
end;
$$;
revoke all on function public.admin_link_parent_by_email(text,uuid) from public;
grant execute on function public.admin_link_parent_by_email(text,uuid) to authenticated;
