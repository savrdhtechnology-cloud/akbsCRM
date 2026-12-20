alter table akbs_crm.network_prospects add column if not exists follow_up_on date;
alter table akbs_crm.network_prospects add column if not exists contact_history jsonb not null default '[]'::jsonb check (jsonb_typeof(contact_history)='array');
create or replace function public.akbs_network_workspace(p_action text,p_data jsonb default '{}'::jsonb,p_token text default '')
returns jsonb language plpgsql security definer set search_path='' as $$
declare u akbs_crm.users; gid uuid; rows jsonb; r jsonb; ph text; inserted int:=0; skipped int:=0; nm text;
begin
 select usr.* into u from akbs_crm.users usr join akbs_crm.crm2_sessions s on s.user_id=usr.id
 where s.token_hash=encode(extensions.digest(p_token,'sha256'),'hex') and s.expires_at>now() and usr.active;
 if u.id is null then return jsonb_build_object('error','Please sign in','status',401); end if;
 if u.role<>'ADMIN' or u.must_change_password or u.profile ? 'account_deleted_at' then return jsonb_build_object('error','Super Admin access required','status',403); end if;
 if p_action='list' then
  return jsonb_build_object('groups',coalesce((select jsonb_agg(to_jsonb(g) order by g.name) from akbs_crm.network_groups g),'[]'::jsonb),
   'prospects',coalesce((select jsonb_agg(to_jsonb(p)||jsonb_build_object('existing_lead',exists(select 1 from akbs_crm.leads l where right(regexp_replace(coalesce(l.phone,''),'[^0-9]','','g'),10)=p.phone)) order by p.name) from akbs_crm.network_prospects p),'[]'::jsonb));
 elsif p_action='import' then
  nm:=btrim(coalesce(p_data->>'group','')); rows:=p_data->'rows';
  if length(nm) not between 1 and 120 or jsonb_typeof(rows) is distinct from 'array' then raise exception 'Group and rows required'; end if;
  if jsonb_array_length(rows) not between 1 and 500 or octet_length(rows::text)>1000000 then raise exception 'Import between 1 and 500 rows'; end if;
  insert into akbs_crm.network_groups(name) values(nm) on conflict(name) do nothing;
  select id into gid from akbs_crm.network_groups where name=nm;
  for r in select value from jsonb_array_elements(rows) loop
    ph:=regexp_replace(coalesce(r->>'phone',''),'[^0-9]','','g');
    if length(ph)=12 and left(ph,2)='91' then ph:=right(ph,10); end if;
    if ph !~ '^[0-9]{10}$' or length(btrim(coalesce(r->>'name',''))) not between 1 and 250 then raise exception 'Invalid name or phone'; end if;
    insert into akbs_crm.network_prospects(group_id,name,phone,address,district,farm_type,source,source_url,evidence)
    values(gid,btrim(r->>'name'),ph,left(coalesce(r->>'address',''),1000),left(coalesce(r->>'district',''),120),left(coalesce(r->>'type','Unknown'),120),left(coalesce(r->>'source',''),250),left(coalesce(r->>'url',''),2000),left(coalesce(r->>'evidence',''),1000))
    on conflict(group_id,phone) do nothing;
    if found then inserted:=inserted+1; else skipped:=skipped+1; end if;
  end loop;
  return jsonb_build_object('inserted',inserted,'skipped',skipped,'group_id',gid);
 elsif p_action='update' then
  if p_data ? 'channel' and (coalesce(p_data->>'channel','') not in ('CALL','WHATSAPP','OTHER') or length(btrim(coalesce(p_data->>'outcome',''))) not between 1 and 500) then raise exception 'A contact channel and outcome are required'; end if;
  update akbs_crm.network_prospects set status=p_data->>'status',notes=left(coalesce(p_data->>'notes',''),2000),
  follow_up_on=case when p_data ? 'follow_up_on' then nullif(p_data->>'follow_up_on','')::date else follow_up_on end,
  contact_history=case when p_data ? 'channel' then contact_history||jsonb_build_array(jsonb_build_object('channel',p_data->>'channel','outcome',btrim(p_data->>'outcome'),'logged_at',now())) else contact_history end,
  updated_at=now()
  where id=(p_data->>'id')::uuid;
  if not found then raise exception 'Prospect not found'; end if;
  return jsonb_build_object('ok',true);
 else raise exception 'Unsupported action'; end if;
end; $$;
revoke all on function public.akbs_network_workspace(text,jsonb,text) from public;
grant execute on function public.akbs_network_workspace(text,jsonb,text) to anon,authenticated,service_role;
