create function public.akbs_sales_review_status(p_token text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not coalesce(akbs_crm.sales_review_authorized(p_token),false) then
    raise insufficient_privilege;
  end if;
  return (
    select jsonb_build_object(
      'running', count(*) filter (where completed_at is null and lease is not null and available_at > now()+interval '4 minutes 40 seconds'),
      'queued', count(*) filter (where completed_at is null and attempts<5 and (lease is null or available_at <= now()+interval '4 minutes 40 seconds')),
      'completed', count(*) filter (where completed_at is not null),
      'lastCompletedAt', max(completed_at)
    )
    from akbs_crm.sales_review_queue
  );
end;
$$;
revoke all on function public.akbs_sales_review_status(text) from public, anon, authenticated;
grant execute on function public.akbs_sales_review_status(text) to anon;

create function public.akbs_sales_review_release(p_token text,p_lead_id uuid,p_lease uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
  if not coalesce(akbs_crm.sales_review_authorized(p_token),false) then
    raise insufficient_privilege;
  end if;
  update akbs_crm.sales_review_queue set lease=null
  where lead_id=p_lead_id and lease=p_lease and completed_at is null;
end;
$$;
revoke all on function public.akbs_sales_review_release(text,uuid,uuid) from public, anon, authenticated;
grant execute on function public.akbs_sales_review_release(text,uuid,uuid) to anon;
notify pgrst, 'reload schema';
