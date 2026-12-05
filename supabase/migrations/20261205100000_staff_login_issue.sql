create or replace function public.akbs_staff_login_issue(p_user_id uuid, p_token text default '')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid;
  staff akbs_crm.users%rowtype;
  config public.akbs_email_settings%rowtype;
  api_key text;
  temporary_password text;
  email_request_id bigint;
begin
  select u.id into actor_id
  from akbs_crm.crm2_sessions s
  join akbs_crm.users u on u.id = s.user_id
  where s.token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex')
    and s.expires_at > now()
    and u.active and not u.must_change_password and u.role = 'ADMIN';

  if actor_id is null then
    return jsonb_build_object('error', 'Super Admin access is required.', 'status', 403);
  end if;

  select * into staff from akbs_crm.users where id = p_user_id for update;
  if staff.id is null or not staff.active or staff.role not in ('MANAGER', 'EMPLOYEE', 'FINANCE') then
    return jsonb_build_object('error', 'Select an active staff account.', 'status', 400);
  end if;

  if coalesce(staff.login, '') !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$' then
    return jsonb_build_object('error', 'This staff account needs an email address as its login ID.', 'status', 400);
  end if;

  select * into config from public.akbs_email_settings where id = 1;
  select decrypted_secret into api_key
  from vault.decrypted_secrets where name = 'akbs_resend_api_key'
  order by created_at desc limit 1;

  if coalesce(api_key, '') = '' then
    return jsonb_build_object('error', 'Set up the CRM email provider before sending login details.', 'status', 503);
  end if;

  if not akbs_crm.rate('staff-login-issue:' || staff.id, 1, 60) then
    return jsonb_build_object('error', 'Wait one minute before sending another temporary password.', 'status', 429);
  end if;

  temporary_password := encode(extensions.gen_random_bytes(18), 'hex') || 'A9!';
  update akbs_crm.users
  set password_hash = extensions.crypt(temporary_password, extensions.gen_salt('bf', 12)),
      must_change_password = true
  where id = staff.id;

  delete from akbs_crm.crm2_sessions where user_id = staff.id;

  select net.http_post(
    url := 'https://api.resend.com/emails',
    headers := jsonb_build_object('Authorization', 'Bearer ' || api_key, 'Content-Type', 'application/json'),
    body := jsonb_build_object(
      'from', coalesce(config.customer_sender_name, 'AKBS Poultry Farming') || ' <' ||
        coalesce(config.customer_sender_email, 'website@akbspoultry.com') || '>',
      'to', jsonb_build_array(staff.login),
      'reply_to', coalesce(config.customer_reply_to, 'info@akbspoultry.com'),
      'subject', 'Your AKBS CRM temporary password',
      'text', concat_ws(chr(10),
        'Hello ' || staff.name || ',', '',
        'Login ID: ' || staff.login,
        'Temporary password: ' || temporary_password,
        'CRM login: https://crm.akbspoultry.com/', '',
        'Set a new password when you first sign in. Keep your login details private.')
    )
  ) into email_request_id;

  perform akbs_crm.security_event(actor_id, 'STAFF_LOGIN_EMAIL_QUEUED', 'user', staff.id::text,
    null, jsonb_build_object('email_request_id', email_request_id));
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.akbs_staff_login_issue(uuid, text) from public;
grant execute on function public.akbs_staff_login_issue(uuid, text) to anon, authenticated, service_role;
