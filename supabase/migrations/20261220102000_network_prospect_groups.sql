create table if not exists akbs_crm.network_groups (
 id uuid primary key default gen_random_uuid(), name text not null unique check (length(name) between 1 and 120), created_at timestamptz not null default now()
);
create table if not exists akbs_crm.network_prospects (
 id uuid primary key default gen_random_uuid(), group_id uuid not null references akbs_crm.network_groups(id) on delete restrict,
 name text not null check(length(name) between 1 and 250), phone text not null check(phone ~ '^[0-9]{10}$'), address text not null default '',
 district text not null default '', farm_type text not null default 'Unknown', source text not null default '', source_url text not null default '',
 evidence text not null default '', status text not null default 'UNCONTACTED' check(status in ('UNCONTACTED','CONTACTED','CONFIRMED','NOT_REACHABLE','NOT_INTERESTED')),
 notes text not null default '', created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(group_id,phone)
);
alter table akbs_crm.network_groups enable row level security;
alter table akbs_crm.network_prospects enable row level security;
revoke all on akbs_crm.network_groups,akbs_crm.network_prospects from public,anon,authenticated;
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
  update akbs_crm.network_prospects set status=p_data->>'status',notes=left(coalesce(p_data->>'notes',''),2000),updated_at=now()
  where id=(p_data->>'id')::uuid;
  if not found then raise exception 'Prospect not found'; end if;
  return jsonb_build_object('ok',true);
 else raise exception 'Unsupported action'; end if;
end; $$;
revoke all on function public.akbs_network_workspace(text,jsonb,text) from public;
grant execute on function public.akbs_network_workspace(text,jsonb,text) to anon,authenticated,service_role;
