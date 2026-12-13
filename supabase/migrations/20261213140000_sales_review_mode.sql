alter table akbs_crm.sales_review_settings add column enabled boolean not null default true;

create or replace function public.akbs_sales_review_claim(p_token text, p_lead_id uuid default null, p_reference text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare job akbs_crm.sales_review_queue; lead akbs_crm.leads;
begin
  if not coalesce(akbs_crm.sales_review_authorized(p_token),false) then
    raise insufficient_privilege;
  end if;
  perform 1 from akbs_crm.sales_review_settings where singleton and enabled for share;
  if not found then return null; end if;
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

create or replace function public.akbs_sales_review_status(p_token text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not coalesce(akbs_crm.sales_review_authorized(p_token),false) then
    raise insufficient_privilege;
  end if;
  return (
    select jsonb_build_object(
      'enabled', (select enabled from akbs_crm.sales_review_settings where singleton),
      'running', count(*) filter (where completed_at is null and lease is not null and available_at > now()+interval '4 minutes 40 seconds'),
      'queued', count(*) filter (where completed_at is null and attempts<5 and (lease is null or available_at <= now()+interval '4 minutes 40 seconds')),
      'completed', count(*) filter (where completed_at is not null),
      'lastCompletedAt', max(completed_at)
    )
    from akbs_crm.sales_review_queue
  );
end;
$$;
create function public.akbs_sales_review_set_mode(p_token text,p_enabled boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
  if not coalesce(akbs_crm.sales_review_authorized(p_token),false) then
    raise insufficient_privilege;
  end if;
  update akbs_crm.sales_review_settings set enabled=p_enabled where singleton;
end;
$$;
revoke all on function public.akbs_sales_review_set_mode(text,boolean) from public,anon,authenticated;
grant execute on function public.akbs_sales_review_set_mode(text,boolean) to anon;

notify pgrst, 'reload schema';
