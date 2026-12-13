create table akbs_crm.sales_review_queue (
  lead_id uuid primary key references akbs_crm.leads(id) on delete cascade,
  available_at timestamptz not null default now(),
  lease uuid,
  attempts integer not null default 0,
  completed_at timestamptz
);
alter table akbs_crm.sales_review_queue enable row level security;
revoke all on akbs_crm.sales_review_queue from public, anon, authenticated;

create table akbs_crm.sales_review_settings (
  singleton boolean primary key default true check (singleton),
  token_hash text not null
);
alter table akbs_crm.sales_review_settings enable row level security;
revoke all on akbs_crm.sales_review_settings from public, anon, authenticated;

create function akbs_crm.enqueue_sales_review() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.source <> 'PARTNER_PORTAL' and new.stage = 'NEW' then
    insert into akbs_crm.sales_review_queue(lead_id) values(new.id) on conflict do nothing;
  end if;
  return new;
end;
$$;
create trigger enqueue_sales_review after insert on akbs_crm.leads
for each row execute function akbs_crm.enqueue_sales_review();

create function akbs_crm.sales_review_authorized(p_token text) returns boolean
language sql stable security definer set search_path='' as $$
  select length(p_token)=64 and exists (
    select 1 from akbs_crm.sales_review_settings
    where token_hash=encode(extensions.digest(p_token,'sha256'),'hex')
  );
$$;

create function public.akbs_sales_review_claim(p_token text, p_lead_id uuid default null, p_reference text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare job akbs_crm.sales_review_queue; lead akbs_crm.leads;
begin
  if not coalesce(akbs_crm.sales_review_authorized(p_token),false) then
    raise insufficient_privilege;
  end if;
  select q.* into job from akbs_crm.sales_review_queue q
  where q.completed_at is null and q.available_at <= now() and q.attempts < 5
    and (p_lead_id is null or q.lead_id=p_lead_id)
    and (p_reference is null or q.lead_id in (select id from akbs_crm.leads where reference=p_reference))
  order by q.available_at,q.lead_id limit 1 for update skip locked;
  if not found then return null; end if;
  select * into lead from akbs_crm.leads where id=job.lead_id;
  if lead.stage in ('LOST','CONVERTED') then
    update akbs_crm.sales_review_queue set completed_at=now() where lead_id=job.lead_id;
    return null;
  end if;
  update akbs_crm.sales_review_queue set lease=gen_random_uuid(), attempts=attempts+1,
    available_at=now()+interval '5 minutes' where lead_id=job.lead_id returning * into job;
  return jsonb_build_object('id',lead.id,'lease',job.lease,
    'stage',lead.stage,'hasLocation',btrim(lead.location)<>'',
    'hasCapacity',lead.capacity>0,'hasBudget',lead.project_cost>0,
    'hasContact',coalesce(lead.phone,'') ~ '[1-9]' or coalesce(lead.email,'')<>'');
end;
$$;

create function public.akbs_sales_review_finish(p_token text,p_lead_id uuid,p_lease uuid,p_action text,p_model text)
returns boolean language plpgsql security definer set search_path='' as $$
declare lead akbs_crm.leads; review_note text;
begin
  if not coalesce(akbs_crm.sales_review_authorized(p_token),false) then
    raise insufficient_privilege;
  end if;
  if p_action not in ('confirm_budget','confirm_location','confirm_capacity','verify_contact','review_requirements')
     or p_model !~ '^gemini-[a-zA-Z0-9.-]+$' then raise invalid_parameter_value; end if;
  select * into lead from akbs_crm.leads where id=p_lead_id for update;
  if not found then return false; end if;
  update akbs_crm.sales_review_queue set completed_at=now()
  where lead_id=p_lead_id and lease=p_lease and completed_at is null;
  if not found then return false; end if;
  if lead.stage in ('LOST','CONVERTED') then return false; end if;
  review_note := case p_action
    when 'confirm_budget' then 'Confirm estimated project budget.'
    when 'confirm_location' then 'Confirm proposed farm location.'
    when 'confirm_capacity' then 'Confirm planned bird capacity.'
    when 'verify_contact' then 'Verify valid contact details before outreach.'
    else 'Review poultry project requirements with sales.' end;
  if not exists (
    select 1 from akbs_crm.workflows where lead_id=p_lead_id and kind in ('task','followup')
    and status not in ('COMPLETED','CANCELLED','REJECTED')
  ) then
    insert into akbs_crm.workflows(lead_id,kind,title,status,notes,due_at,assignee_id,shared)
    values(p_lead_id,'task','Workforce: AI sales review','OPEN',review_note,now()+interval '1 day',lead.assigned_to,false);
  end if;
  insert into akbs_crm.activities(lead_id,actor_name,action,note,shared)
  values(p_lead_id,'AI Workforce','AI_SALES_REVIEW_COMPLETED',review_note||' Model: '||p_model,false);
  return true;
end;
$$;
revoke all on function public.akbs_sales_review_claim(text,uuid,text) from public,anon,authenticated;
revoke all on function public.akbs_sales_review_finish(text,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.akbs_sales_review_claim(text,uuid,text) to anon;
grant execute on function public.akbs_sales_review_finish(text,uuid,uuid,text,text) to anon;
