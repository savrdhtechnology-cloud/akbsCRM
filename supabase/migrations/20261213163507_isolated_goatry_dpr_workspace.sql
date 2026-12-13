create table if not exists akbs_crm.goatry_dpr_projects (
 id uuid primary key default gen_random_uuid(),
 data jsonb not null check (jsonb_typeof(data)='object' and octet_length(data::text)<=65536),
 version integer not null default 1 check(version>0),
 created_by uuid not null references akbs_crm.users(id),
 updated_at timestamptz not null default now()
);
alter table akbs_crm.goatry_dpr_projects enable row level security;
revoke all on akbs_crm.goatry_dpr_projects from public, anon, authenticated;
create or replace function public.akbs_goatry_dpr_workspace(p_action text,p_data jsonb,p_token text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor akbs_crm.users; rowdata akbs_crm.goatry_dpr_projects;
begin
 select u.* into actor from akbs_crm.users u join akbs_crm.crm2_sessions s on s.user_id=u.id
 where s.token_hash=encode(extensions.digest(p_token,'sha256'),'hex') and s.expires_at>now() and u.active limit 1;
 if actor.id is null then return jsonb_build_object('error','Please sign in','status',401); end if;
 if actor.role is distinct from 'ADMIN' or actor.must_change_password is distinct from false then return jsonb_build_object('error','Super Admin required','status',403); end if;
 if p_action='list' then return jsonb_build_object('projects',coalesce((select jsonb_agg(to_jsonb(r) order by r.updated_at desc) from akbs_crm.goatry_dpr_projects r),'[]'::jsonb)); end if;
 if p_action is distinct from 'save' then return jsonb_build_object('error','Invalid action','status',400); end if;
 if jsonb_typeof(p_data->'project') is distinct from 'object' or octet_length((p_data->'project')::text)>65536 or length(trim(coalesce(p_data#>>'{project,company}','')))=0 then return jsonb_build_object('error','Invalid project','status',400); end if;
 if nullif(p_data->>'id','') is null then
  insert into akbs_crm.goatry_dpr_projects(data,created_by) values(p_data->'project',actor.id) returning * into rowdata;
 else
  update akbs_crm.goatry_dpr_projects set data=p_data->'project',version=version+1,updated_at=now()
  where id=(p_data->>'id')::uuid and version=(p_data->>'version')::integer returning * into rowdata;
  if rowdata.id is null then return jsonb_build_object('error','Project changed; reload saved version','status',409); end if;
 end if;
 return jsonb_build_object('project',to_jsonb(rowdata));
exception when invalid_text_representation or numeric_value_out_of_range then return jsonb_build_object('error','Invalid project ID or version','status',400);
end $$;
revoke all on function public.akbs_goatry_dpr_workspace(text,jsonb,text) from public, anon, authenticated;
grant execute on function public.akbs_goatry_dpr_workspace(text,jsonb,text) to anon,authenticated;
