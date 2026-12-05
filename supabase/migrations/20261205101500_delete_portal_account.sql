begin;

create or replace function akbs_crm.keep_deleted_account_disabled()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.profile->>'account_deleted_at' is not null and (
    new.active or new.password_hash is distinct from old.password_hash
    or new.profile->>'account_deleted_at' is distinct from old.profile->>'account_deleted_at'
  ) then
    raise exception 'Deleted accounts cannot be reactivated.';
  end if;
  return new;
end;
$$;
drop trigger if exists keep_deleted_account_disabled on akbs_crm.users;
create trigger keep_deleted_account_disabled before update on akbs_crm.users
for each row execute function akbs_crm.keep_deleted_account_disabled();

create or replace function akbs_crm.reject_deleted_portal_session()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  deleted_at text;
begin
  select u.profile->>'account_deleted_at' into deleted_at
  from akbs_crm.portal_custom_accounts a
  join akbs_crm.users u on u.id = a.crm_user_id
  where a.kind = new.kind and lower(a.email) = lower(new.email)
  for share of u;

  if deleted_at is not null then
    raise exception 'Portal account unavailable. Contact AKBS support.';
  end if;
  return new;
end;
$$;
revoke all on function akbs_crm.reject_deleted_portal_session() from public, anon, authenticated;
drop trigger if exists reject_deleted_portal_session on akbs_crm.portal_custom_sessions;
create trigger reject_deleted_portal_session before insert on akbs_crm.portal_custom_sessions
for each row execute function akbs_crm.reject_deleted_portal_session();

create or replace function public.akbs_delete_portal_account(p_user_id uuid, p_token text default '')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  admin_id uuid;
  target akbs_crm.users%rowtype;
begin
  select u.id into admin_id
  from akbs_crm.crm2_sessions s join akbs_crm.users u on u.id = s.user_id
  where s.token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex')
    and s.expires_at > now() and u.active and not u.must_change_password and u.role = 'ADMIN';

  if admin_id is null then
    return jsonb_build_object('error', 'Super Admin access is required.', 'status', 403);
  end if;

  select * into target from akbs_crm.users where id = p_user_id for update;
  if target.id is null or target.role not in ('EMPLOYEE', 'MANAGER', 'FINANCE', 'CUSTOMER', 'PARTNER') then
    return jsonb_build_object('error', 'Select a staff, customer or partner account.', 'status', 400);
  end if;

  if target.profile->>'account_deleted_at' is not null then
    return jsonb_build_object('ok', true);
  end if;

  update akbs_crm.users
  set active = false,
      password_hash = null,
      profile = coalesce(profile, '{}'::jsonb) || jsonb_build_object('account_deleted_at', now())
  where id = target.id;

  delete from akbs_crm.crm2_sessions where user_id = target.id;

  update akbs_crm.portal_custom_sessions s
  set revoked_at = now()
  where s.revoked_at is null and exists (
    select 1 from akbs_crm.portal_custom_accounts a
    where a.crm_user_id = target.id and a.kind = s.kind and lower(a.email) = lower(s.email)
  );

  perform akbs_crm.security_event(admin_id, 'ACCOUNT_DELETED', 'user', target.id::text);
  return jsonb_build_object('ok', true);
end;
$$;
revoke all on function public.akbs_delete_portal_account(uuid, text) from public;
grant execute on function public.akbs_delete_portal_account(uuid, text) to anon, authenticated, service_role;

commit;
