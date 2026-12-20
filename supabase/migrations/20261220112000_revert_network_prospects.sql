-- Revert only the isolated Network Prospects module.
-- Refuse to remove any other groups, edited prospects, or new records.
do $$
begin
 if (select count(*) from akbs_crm.network_groups)=0 and (select count(*) from akbs_crm.network_prospects)=0 then return; end if;
 if (select count(*) from akbs_crm.network_groups) <> 1
 or not exists (select 1 from akbs_crm.network_groups where name='MP Poultry Farmers – Network Development')
 or (select count(*) from akbs_crm.network_prospects) <> 50
 or exists (select 1 from akbs_crm.network_prospects where status <> 'UNCONTACTED' or follow_up_on is not null or notes <> '' or jsonb_array_length(contact_history)>0)
 then raise exception 'Network prospect data changed since rollback inspection; stop'; end if;
end $$;
drop function public.akbs_network_workspace(text,jsonb,text);
drop table akbs_crm.network_prospects;
drop table akbs_crm.network_groups;
