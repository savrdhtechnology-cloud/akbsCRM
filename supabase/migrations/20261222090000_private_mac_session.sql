-- Extend only a newly password-authenticated, explicitly opted-in administrator session.
-- Existing sessions, normal staff logins, portal sessions and revocation are unchanged.
create or replace function public.akbs_staff_private_mac_login(p_data jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  result jsonb;
  new_token text;
  updated integer;
begin
  result := public.akbs_crm_workspace('login', p_data, '');
  new_token := result->>'token';
  if result ? 'error' or coalesce(new_token, '') !~ '^[a-f0-9]{64}$' then
    return result;
  end if;
  update akbs_crm.crm2_sessions s
  set expires_at = now() + interval '30 days'
  from akbs_crm.users u
  where s.token_hash = encode(extensions.digest(new_token, 'sha256'), 'hex')
    and s.user_id = u.id
    and s.created_at >= now() - interval '1 minute'
    and s.expires_at > now()
    and u.active and not u.must_change_password and u.role = 'ADMIN'
    and lower(trim(u.login)) = 'admin@akbspoultry.com';
  get diagnostics updated = row_count;
  return result || jsonb_build_object('private_mac_session', updated = 1);
end;
$$;
revoke all on function public.akbs_staff_private_mac_login(jsonb) from public;
grant execute on function public.akbs_staff_private_mac_login(jsonb) to anon, authenticated, service_role;
