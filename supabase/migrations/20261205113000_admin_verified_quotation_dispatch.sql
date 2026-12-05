-- Existing records retain their history. An Admin must verify any older approval before issuing a new link.
alter table public.soft_quotations
  add column if not exists admin_verified_version integer,
  add column if not exists approved_quotation_fonts jsonb;

CREATE OR REPLACE FUNCTION public.akbs_soft_quotation_workspace(p_action text, p_data jsonb DEFAULT '{}'::jsonb, p_token text DEFAULT ''::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  u akbs_crm.users;
  q public.soft_quotations;
  qid uuid;
  lead_uuid uuid;
  quote jsonb;
  next_status text;
  actor_role text;
  visible_ok boolean;
  t public.soft_quotation_templates;
begin
  select usr.* into u
  from akbs_crm.users usr
  join akbs_crm.crm2_sessions s on s.user_id=usr.id
  where s.token_hash=encode(extensions.digest(p_token,'sha256'),'hex')
    and s.expires_at>now()
    and usr.active
  limit 1;

  if u.id is null then
    return jsonb_build_object('error','Please sign in','status',401);
  end if;

  if u.must_change_password or u.role not in ('ADMIN','MANAGER','EMPLOYEE') then return jsonb_build_object('error','Staff access denied','status',403);end if;
  actor_role := case
    when u.role='ADMIN' then 'admin'
    when u.role='MANAGER' then 'manager'
    else 'employee'
  end;

  if p_action='list' then
    return jsonb_build_object(
      'quotes',
      coalesce((
        select jsonb_agg(
          coalesce(sq.akbs_payload,'{}'::jsonb)
          || jsonb_build_object(
            'id',sq.id,
            'quotationNo',sq.quotation_no,
            'status',sq.status,
            'version',sq.current_version,
            'acceptanceToken',null,
            'adminVerified',coalesce(sq.admin_verified_version=sq.current_version,false),
            'quotationFonts',sq.approved_quotation_fonts,
            'createdBy',sq.created_by,
            'createdByRole',sq.created_by_role,
            'createdAt',sq.created_at,
            'modifiedBy',sq.modified_by,
            'modifiedAt',sq.updated_at,
            'approvedBy',sq.approved_by,
            'approvedAt',sq.approved_at,
            'rejectedBy',sq.rejected_by,
            'rejectedAt',sq.rejected_at,
            'rejectionReason',sq.rejection_reason,
            'sentAt',sq.sent_at,
            'viewedAt',sq.viewed_at,
            'acceptedAt',sq.accepted_at
          )
          order by sq.updated_at desc
        )
        from public.soft_quotations sq
        where
          case
            when u.role='ADMIN' then true
            when u.role='MANAGER' then exists(
              select 1 from akbs_crm.leads l
              where l.id=nullif(sq.akbs_payload->>'akbsLeadId','')::uuid
                and l.manager_id=u.id
            )
            when u.role='EMPLOYEE' then exists(
              select 1 from akbs_crm.leads l
              where l.id=nullif(sq.akbs_payload->>'akbsLeadId','')::uuid
                and l.assigned_to=u.id
            )
            else false
          end
      ),'[]'::jsonb)
    );
  end if;

  if p_action in ('save_draft','submit_review') then
    quote := coalesce(p_data->'quote','{}'::jsonb);
    if jsonb_typeof(quote)<>'object' or octet_length(quote::text)>120000 then raise exception 'Invalid quotation';end if;
    quote := quote - array['approvedBy','approvedAt','rejectedBy','rejectedAt','sentAt','viewedAt','acceptedAt','acceptanceToken','createdBy','createdByRole','requestedByUserId','reportingManagerId','adminVerified','quotationFonts'];
    begin
      lead_uuid := nullif(quote#>>'{customer,leadId}','')::uuid;
    exception when others then
      lead_uuid := null;
    end;

    if lead_uuid is null then
      return jsonb_build_object('error','Select an existing assigned lead before creating a quotation.','status',400);
    end if;

    select akbs_crm.visible(u,l) into visible_ok
    from akbs_crm.leads l where l.id=lead_uuid;

    if coalesce(visible_ok,false) is not true then
      return jsonb_build_object('error','This lead is not available in your assigned scope.','status',403);
    end if;

    if u.role='EMPLOYEE' then
      select * into t
      from public.soft_quotation_templates
      where active=true and approved=true
        and template_code='AKBS-EC-BROILER-20000'
      order by updated_at desc
      limit 1;

      quote := quote
        || jsonb_build_object(
          'projectName',coalesce(t.template_name,'20,000 Birds Environment Controlled Broiler Farm'),
          'projectType',coalesce(t.project_type,'Environment Controlled Broiler Farm'),
          'projectCapacity',coalesce(t.capacity,20000),
          'projectUnit',coalesce(t.capacity_unit,'Birds'),
          'shedSize',coalesce(t.project_data->>'shedSize','300 ft × 40 ft'),
          'coveredArea',coalesce(t.project_data->>'coveredArea','12,000 Sq.ft.'),
          'technology',coalesce(t.project_data->>'technology','Environment Controlled / Tunnel Ventilation'),
          'technicalSpecifications',coalesce(t.technical_specifications,quote->'technicalSpecifications'),
          'scopeOfWork',coalesce(t.scope_of_work,quote->'scopeOfWork'),
          'costBreakup',coalesce(t.cost_breakup,quote->'costBreakup'),
          'exclusions',coalesce(t.exclusions,quote->'exclusions'),
          'executionTimeline',coalesce(t.execution_timeline,quote->'executionTimeline'),
          'commercialTerms',coalesce(t.commercial_terms,quote->'commercialTerms'),
          'templateLocked',true,
          'employeeRequestOnly',true
        );

      next_status := case when p_action='submit_review' then 'REVIEW' else 'DRAFT' end;
    else
      next_status := case when p_action='submit_review' then 'REVIEW' else 'DRAFT' end;
    end if;

    begin
      qid := nullif(quote->>'id','')::uuid;
    exception when others then
      qid := null;
    end;

    if qid is null or not exists(select 1 from public.soft_quotations where id=qid) then
      insert into public.soft_quotations(
        id,quotation_no,lead_id,customer_snapshot,project_name,project_type,project_location,
        project_capacity,project_unit,shed_size,covered_area,technology,estimated_project_cost,
        quotation_validity_days,valid_until,expected_completion_timeline,project_overview,
        technical_specifications,scope_of_work,cost_breakup,exclusions,commercial_terms,
        project_economics,execution_timeline,subtotal,tax_amount,other_charges,discount,grand_total,
        status,current_version,acceptance_token,created_by,created_by_role,modified_by,modified_by_role,
        customer_acceptance_required,akbs_payload
      ) values (
        coalesce(qid,gen_random_uuid()),
        coalesce(nullif(quote->>'quotationNo',''),public.next_soft_quotation_number()),
        null,
        coalesce(quote->'customer','{}'::jsonb),
        coalesce(quote->>'projectName',''),
        coalesce(quote->>'projectType',''),
        coalesce(quote->>'projectLocation',''),
        coalesce((quote->>'projectCapacity')::numeric,0),
        coalesce(quote->>'projectUnit','Birds'),
        coalesce(quote->>'shedSize',''),
        coalesce(quote->>'coveredArea',''),
        coalesce(quote->>'technology',''),
        coalesce((quote->>'estimatedProjectCost')::numeric,0),
        greatest(coalesce((quote->>'quotationValidity')::integer,30),1),
        nullif(quote->>'validUntil','')::date,
        coalesce(quote->>'expectedCompletionTimeline','Requires Confirmation'),
        coalesce(quote->>'projectOverview',''),
        coalesce(quote->'technicalSpecifications','{}'::jsonb),
        coalesce(quote->'scopeOfWork','[]'::jsonb),
        coalesce(quote->'costBreakup','[]'::jsonb),
        coalesce(quote->'exclusions','[]'::jsonb),
        coalesce(quote->'commercialTerms','{}'::jsonb),
        coalesce(quote->'projectEconomics','{}'::jsonb),
        coalesce(quote->'executionTimeline','[]'::jsonb),
        coalesce((quote->>'subtotal')::numeric,0),
        coalesce((quote->>'taxAmount')::numeric,0),
        coalesce((quote->>'otherCharges')::numeric,0),
        coalesce((quote->>'discount')::numeric,0),
        coalesce((quote->>'grandTotal')::numeric,0),
        next_status,
        1,
        gen_random_uuid(),
        u.name,
        actor_role,
        u.name,
        actor_role,
        true,
        quote || jsonb_build_object(
          'akbsLeadId',lead_uuid,
          'requestedByUserId',u.id,
          'requestedByName',u.name,
          'reportingManagerId',u.manager_id
        )
      )
      returning * into q;
    else
      select * into q from public.soft_quotations where id=qid for update;
      if not exists(select 1 from akbs_crm.leads l where l.id=nullif(q.akbs_payload->>'akbsLeadId','')::uuid and akbs_crm.visible(u,l)) or nullif(q.akbs_payload->>'akbsLeadId','')::uuid is distinct from lead_uuid then return jsonb_build_object('error','Quotation is outside your assigned scope','status',403);end if;
      if q.status not in ('DRAFT','REJECTED') and not(u.role in ('ADMIN','MANAGER') and q.status='REVIEW') then return jsonb_build_object('error','Only draft, rejected or Admin-review quotations can be edited','status',409);end if;

      if u.role='EMPLOYEE' and coalesce(q.akbs_payload->>'requestedByUserId','')<>u.id::text then
        return jsonb_build_object('error','You can only edit your own quotation request.','status',403);
      end if;
      if q.status not in ('DRAFT','REJECTED') and u.role='EMPLOYEE' then
        return jsonb_build_object('error','This request is already under Admin review.','status',409);
      end if;

      update public.soft_quotations
      set customer_snapshot=coalesce(quote->'customer',customer_snapshot),
          project_name=coalesce(quote->>'projectName',project_name),
          project_type=coalesce(quote->>'projectType',project_type),
          project_location=coalesce(quote->>'projectLocation',project_location),
          project_capacity=coalesce((quote->>'projectCapacity')::numeric,project_capacity),
          project_unit=coalesce(quote->>'projectUnit',project_unit),
          shed_size=coalesce(quote->>'shedSize',shed_size),
          covered_area=coalesce(quote->>'coveredArea',covered_area),
          technology=coalesce(quote->>'technology',technology),
          estimated_project_cost=coalesce((quote->>'estimatedProjectCost')::numeric,estimated_project_cost),
          quotation_validity_days=greatest(coalesce((quote->>'quotationValidity')::integer,quotation_validity_days),1),
          valid_until=coalesce(nullif(quote->>'validUntil','')::date,valid_until),
          expected_completion_timeline=coalesce(quote->>'expectedCompletionTimeline',expected_completion_timeline),
          project_overview=coalesce(quote->>'projectOverview',project_overview),
          technical_specifications=coalesce(quote->'technicalSpecifications',technical_specifications),
          scope_of_work=coalesce(quote->'scopeOfWork',scope_of_work),
          cost_breakup=coalesce(quote->'costBreakup',cost_breakup),
          exclusions=coalesce(quote->'exclusions',exclusions),
          commercial_terms=coalesce(quote->'commercialTerms',commercial_terms),
          project_economics=coalesce(quote->'projectEconomics',project_economics),
          execution_timeline=coalesce(quote->'executionTimeline',execution_timeline),
          subtotal=coalesce((quote->>'subtotal')::numeric,subtotal),
          tax_amount=coalesce((quote->>'taxAmount')::numeric,tax_amount),
          other_charges=coalesce((quote->>'otherCharges')::numeric,other_charges),
          discount=coalesce((quote->>'discount')::numeric,discount),
          grand_total=coalesce((quote->>'grandTotal')::numeric,grand_total),
          status=next_status,
          admin_verified_version=null,
          approved_quotation_fonts=null,
          approved_by=null,
          approved_at=null,
          updated_at=clock_timestamp(),
          modified_by=u.name,
          modified_by_role=actor_role,
          akbs_payload=quote || jsonb_build_object(
            'akbsLeadId',lead_uuid,
            'requestedByUserId',coalesce(q.akbs_payload->>'requestedByUserId',u.id::text),
            'requestedByName',coalesce(q.akbs_payload->>'requestedByName',u.name),
            'reportingManagerId',coalesce(q.akbs_payload->>'reportingManagerId',u.manager_id::text)
          )
      where id=qid
      returning * into q;
    end if;

    perform akbs_crm.audit(
      u.id,lead_uuid,
      case when next_status='REVIEW' then 'SOFT_QUOTATION_REVIEW_REQUESTED' else 'SOFT_QUOTATION_DRAFT_SAVED' end,
      q.quotation_no||' · '||next_status,false
    );

    return jsonb_build_object('ok',true,'id',q.id,'quotation_no',q.quotation_no,'status',q.status,'version',q.current_version);
  end if;

  qid := nullif(p_data->>'id','')::uuid;
  select * into q from public.soft_quotations where id=qid for update;
  if q.id is null then return jsonb_build_object('error','Quotation not found','status',404); end if;

  begin
    lead_uuid := nullif(q.akbs_payload->>'akbsLeadId','')::uuid;
  exception when others then
    lead_uuid := null;
  end;

  if u.role='MANAGER' and not exists(
    select 1 from akbs_crm.leads l where l.id=lead_uuid and l.manager_id=u.id
  ) then
    return jsonb_build_object('error','This quotation is outside your team.','status',403);
  end if;
  if u.role<>'ADMIN' then
    return jsonb_build_object('error','Only Admin can verify or dispatch a quotation.','status',403);
  end if;

  if p_action='approve' then
    if q.status not in ('REVIEW','APPROVED','SENT','VIEWED')
       or q.admin_verified_version is not distinct from q.current_version then
      return jsonb_build_object('error','This quotation is not awaiting Admin verification.','status',409);
    end if;
    if q.updated_at is distinct from nullif(p_data->>'expectedModifiedAt','')::timestamptz then
      return jsonb_build_object('error','Quotation changed. Reopen the latest version before approving.','status',409);
    end if;
    if coalesce(q.grand_total,0)<=0 or coalesce(q.project_capacity,0)<=0
       or nullif(btrim(q.customer_snapshot->>'customerName'),'') is null
       or nullif(btrim(q.project_location),'') is null
       or q.valid_until is null or q.valid_until<current_date then
      return jsonb_build_object('error','Confirm customer, site, capacity, pricing and validity before approval.','status',422);
    end if;
    update public.soft_quotations
      set status='APPROVED',approved_by=u.name,approved_at=now(),
          admin_verified_version=q.current_version,
          approved_quotation_fonts=jsonb_build_object(
            'body',case when p_data->>'bodyFont' in ('jakarta','inter','segoe','roboto','poppins','manrope','dm','outfit','arial') then p_data->>'bodyFont' else 'system' end,
            'heading',case when p_data->>'headingFont' in ('jakarta','inter','segoe','roboto','poppins','manrope','dm','outfit','arial') then p_data->>'headingFont' else 'system' end
          ),
          acceptance_token=gen_random_uuid(),sent_at=null,viewed_at=null,
          modified_by=u.name,modified_by_role=actor_role
      where id=q.id returning * into q;
    perform akbs_crm.audit(u.id,lead_uuid,'SOFT_QUOTATION_APPROVED',q.quotation_no,false);
    return jsonb_build_object('ok',true,'status',q.status);
  elsif p_action='reject' then
    if q.status not in ('REVIEW','APPROVED','SENT','VIEWED')
       or q.admin_verified_version is not distinct from q.current_version
       or q.updated_at is distinct from nullif(p_data->>'expectedModifiedAt','')::timestamptz then
      return jsonb_build_object('error','Reopen the latest quotation before requesting a revision.','status',409);
    end if;
    update public.soft_quotations
      set status='REJECTED',rejected_by=u.name,rejected_at=now(),
          rejection_reason=coalesce(p_data->>'reason','Revision requested by Admin'),
          modified_by=u.name,modified_by_role=actor_role
      where id=q.id returning * into q;
    perform akbs_crm.audit(u.id,lead_uuid,'SOFT_QUOTATION_REJECTED',q.quotation_no||' · '||q.rejection_reason,false);
    return jsonb_build_object('ok',true,'status',q.status);
  elsif p_action='mark_sent' then
    if q.admin_verified_version is distinct from q.current_version
       or q.status not in ('APPROVED','SENT','VIEWED') or q.archived_at is not null
       or q.valid_until is null or q.valid_until<current_date then
      return jsonb_build_object('error','A current Admin-approved quotation is required for dispatch.','status',409);
    end if;
    if q.status='APPROVED' then
      update public.soft_quotations
        set status='SENT',sent_at=now(),modified_by=u.name,modified_by_role=actor_role
        where id=q.id returning * into q;
      perform akbs_crm.audit(u.id,lead_uuid,'SOFT_QUOTATION_LINK_RELEASED',q.quotation_no,true);
    end if;
    return jsonb_build_object('ok',true,'status',q.status,'acceptanceToken',q.acceptance_token);
  end if;

  return jsonb_build_object('error','Unknown quotation action','status',400);
end $function$
;

CREATE OR REPLACE FUNCTION public.akbs_send_approved_soft_quotation_email(p_quotation_id uuid, p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  u akbs_crm.users;
  q public.soft_quotations;
  resend_key text;
  cfg public.akbs_email_settings%rowtype;
  recipient text;
  customer_name text;
  html text;
begin
  select usr.* into u
  from akbs_crm.users usr
  join akbs_crm.crm2_sessions s on s.user_id=usr.id
  where s.token_hash=encode(extensions.digest(p_token,'sha256'),'hex')
    and s.expires_at>now()
    and usr.active
  limit 1;

  if u.id is null then return jsonb_build_object('error','Please sign in','status',401); end if;
  if u.must_change_password then return jsonb_build_object('error','Change your temporary password first','status',403);end if;
  if u.role<>'ADMIN' then
    return jsonb_build_object('error','Only Admin can dispatch quotations.','status',403);
  end if;

  select * into q from public.soft_quotations where id=p_quotation_id for update;
  if q.id is null then return jsonb_build_object('error','Quotation not found','status',404); end if;
  if not exists(select 1 from akbs_crm.leads l where l.id=nullif(q.akbs_payload->>'akbsLeadId','')::uuid and akbs_crm.visible(u,l)) then return jsonb_build_object('error','Quotation not found','status',404);end if;
  if not akbs_crm.rate('quote-email:'||u.id,10,3600) then return jsonb_build_object('error','Please try later','status',429);end if;
  if q.admin_verified_version is distinct from q.current_version
     or q.status not in ('APPROVED','SENT','VIEWED') or q.archived_at is not null
     or q.valid_until is null or q.valid_until<current_date then
    return jsonb_build_object('error','Approve the quotation before sending it to the customer.','status',409);
  end if;

  recipient := lower(trim(coalesce(q.customer_snapshot->>'email','')));
  customer_name := coalesce(nullif(q.customer_snapshot->>'customerName',''),'Customer');
  if recipient !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$' then
    return jsonb_build_object('error','Customer email is missing or invalid.','status',400);
  end if;

  select * into cfg from public.akbs_email_settings where id=1;
  select decrypted_secret into resend_key
  from vault.decrypted_secrets
  where name='akbs_resend_api_key'
  order by created_at desc limit 1;

  if coalesce(resend_key,'')='' then
    return jsonb_build_object('error','Email service is not configured.','status',500);
  end if;

  html :=
    '<div style="font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Arial,sans-serif;max-width:680px;margin:auto;border:1px solid #bae6fd;border-radius:16px;overflow:hidden">'
    ||'<div style="background:#071722;color:white;padding:24px"><img src="https://crm.akbspoultry.com/akbs-quotation-logo.jpg" width="168" alt="AKBS Poultry Farming" style="display:block;background:white;margin-bottom:14px"><h2 style="margin:0">Soft Quotation</h2></div>'
    ||'<div style="padding:28px;color:#102531">'
    ||'<p>Dear '||replace(replace(customer_name,'&','&amp;'),'<','&lt;')||',</p>'
    ||'<p>Your approved preliminary soft quotation is ready for review.</p>'
    ||'<div style="background:#ecfeff;border:1px solid #bae6fd;border-radius:12px;padding:16px;margin:18px 0">'
    ||'<p style="margin:5px 0"><strong>Quotation:</strong> '||replace(replace(q.quotation_no,'&','&amp;'),'<','&lt;')||'</p>'
    ||'<p style="margin:5px 0"><strong>Project:</strong> '||replace(replace(q.project_name,'&','&amp;'),'<','&lt;')||'</p>'
    ||'<p style="margin:5px 0"><strong>Estimated Project Cost:</strong> ₹'||to_char(q.grand_total,'FM99,99,99,99,990')||'</p>'
    ||'</div>'
    ||'<p><a href="https://crm.akbspoultry.com/soft-quotations/accept/'||q.acceptance_token::text||'" style="display:inline-block;background:#071722;color:white;text-decoration:none;padding:12px 18px;border-radius:10px;font-weight:bold">Review / Accept Quotation</a></p>'
    ||'<p style="font-size:12px;color:#66736c">This is a preliminary project estimate and remains subject to final site survey, engineering review, scope confirmation and applicable commercial terms.</p>'
    ||'</div></div>';

  perform net.http_post(
    url:='https://api.resend.com/emails',
    headers:=jsonb_build_object(
      'Authorization','Bearer '||resend_key,
      'Idempotency-Key','akbs-quotation-'||q.id::text||'-'||q.acceptance_token::text,
      'Content-Type','application/json'
    ),
    body:=jsonb_build_object(
      'from',coalesce(cfg.customer_sender_name,'AKBS Poultry Farming')||' <'||coalesce(cfg.customer_sender_email,'website@akbspoultry.com')||'>',
      'to',jsonb_build_array(recipient),
      'subject','AKBS Soft Quotation - '||q.quotation_no,
      'html',html,
      'reply_to',coalesce(cfg.customer_reply_to,'info@akbspoultry.com')
    )
  );

  if q.status='APPROVED' then
    update public.soft_quotations
    set status='SENT',sent_at=now(),modified_by=u.name,
        modified_by_role='admin'
    where id=q.id;
  end if;

  perform akbs_crm.audit(u.id,nullif(q.akbs_payload->>'akbsLeadId','')::uuid,'SOFT_QUOTATION_EMAIL_QUEUED',q.quotation_no,true);
  return jsonb_build_object('ok',true,'queued_to',recipient);
end $function$
;

CREATE OR REPLACE FUNCTION public.get_soft_quotation_for_acceptance(p_token uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  q public.soft_quotations%rowtype;
begin
  select * into q
  from public.soft_quotations
  where acceptance_token=p_token
    and status in ('SENT','VIEWED')
    and admin_verified_version=current_version
    and archived_at is null and valid_until>=current_date
  limit 1 for update;

  if q.id is null then
    return jsonb_build_object('error','Quotation link is invalid or no longer available.');
  end if;

  if q.status='SENT' then
    update public.soft_quotations
    set status='VIEWED', viewed_at=coalesce(viewed_at,now())
    where id=q.id;
    q.status := 'VIEWED';
  end if;

  return jsonb_build_object(
    'id',q.id,
    'quotation_no',q.quotation_no,
    'version',q.current_version,
    'status',q.status,
    'customer',q.customer_snapshot,
    'project_name',q.project_name,
    'project_type',q.project_type,
    'capacity',q.project_capacity,
    'project_unit',q.project_unit,
    'estimated_project_cost',q.estimated_project_cost,
    'grand_total',q.grand_total,
    'valid_until',q.valid_until,
    'document', (
      select coalesce(jsonb_object_agg(field.key, field.value),'{}'::jsonb)
      from jsonb_each(coalesce(q.akbs_payload,'{}'::jsonb)) field
      where field.key in (
        'projectCapacity','projectType','projectUnit','projectLocation','technology',
        'shedSize','coveredArea','costBreakup','commercialTerms'
      )
    ) || jsonb_build_object(
      'quotationNo',q.quotation_no,'version',q.current_version,'status',q.status,
      'createdAt',q.created_at,'validUntil',q.valid_until,'grandTotal',q.grand_total,
      'approvedBy',q.approved_by,'adminVerified',true,'quotationFonts',q.approved_quotation_fonts,
      'subtotal',q.subtotal,'taxAmount',q.tax_amount,'otherCharges',q.other_charges,'discount',q.discount,
      'customer',q.customer_snapshot - array['leadId','customerId','crmCustomerId']
    )
  );
end;
$function$
;

CREATE OR REPLACE FUNCTION public.accept_soft_quotation(p_token uuid, p_customer_name text, p_customer_email text DEFAULT NULL::text, p_customer_mobile text DEFAULT NULL::text, p_typed_signature text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  q public.soft_quotations%rowtype;
  v_headers jsonb;
  v_ip inet;
  v_ua text;
begin
 if length(coalesce(p_customer_name,''))>200 or length(coalesce(p_customer_email,''))>254 or length(coalesce(p_customer_mobile,''))>40 or length(coalesce(p_typed_signature,''))>200 then return jsonb_build_object('error','Input too long');end if;
  if length(trim(coalesce(p_customer_name,''))) < 2 then
    return jsonb_build_object('error','Customer name is required.');
  end if;
  if length(trim(coalesce(p_typed_signature,''))) < 2 then
    return jsonb_build_object('error','Typed signature is required.');
  end if;

  select * into q
  from public.soft_quotations
  where acceptance_token=p_token
    and status in ('SENT','VIEWED')
    and admin_verified_version=current_version
    and archived_at is null
  for update;

  if q.id is null then
    return jsonb_build_object('error','Quotation link is invalid or no longer available.');
  end if;

  if q.valid_until is null or q.valid_until < current_date then
    update public.soft_quotations set status='EXPIRED' where id=q.id;
    return jsonb_build_object('error','This quotation has expired.');
  end if;

  begin
    v_headers := current_setting('request.headers',true)::jsonb;
    v_ua := v_headers->>'user-agent';
    if coalesce(v_headers->>'x-forwarded-for','') <> '' then
      v_ip := split_part(v_headers->>'x-forwarded-for',',',1)::inet;
    end if;
  exception when others then
    v_ip := null;
    v_ua := null;
  end;

  insert into public.soft_quotation_acceptance(
    quotation_id,version,customer_name,customer_email,customer_mobile,typed_signature,ip_address,user_agent
  )
  values(q.id,q.current_version,trim(p_customer_name),nullif(trim(coalesce(p_customer_email,'')),''),nullif(trim(coalesce(p_customer_mobile,'')),''),trim(p_typed_signature),v_ip,v_ua)
  on conflict(quotation_id,version) do nothing;

  update public.soft_quotations
  set status='ACCEPTED', accepted_at=now()
  where id=q.id;

  perform public.st_crm_write_audit(
    coalesce(p_customer_email,p_customer_mobile,p_customer_name),
    'customer',
    'SOFT_QUOTATION_ACCEPTED',
    'soft_quotation',
    q.id::text,
    null,
    jsonb_build_object('version',q.current_version,'customer_name',p_customer_name),
    null,
    v_ip
  );

  return jsonb_build_object('ok',true,'quotation_no',q.quotation_no,'version',q.current_version);
end;
$function$
;
