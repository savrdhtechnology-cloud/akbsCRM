-- DPR inputs are versioned JSONB. Preserve prior snapshots without rewriting projects.
create table if not exists akbs_crm.dpr_project_revisions (
  project_id uuid not null,
  version integer not null,
  data jsonb not null,
  project_creator uuid,
  recorded_by uuid,
  recorded_at timestamptz not null default now(),
  primary key (project_id, version)
);

alter table akbs_crm.dpr_project_revisions enable row level security;
revoke all on akbs_crm.dpr_project_revisions from public, anon, authenticated;

create or replace function akbs_crm.capture_dpr_project_revision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    insert into akbs_crm.dpr_project_revisions
      (project_id, version, data, project_creator, recorded_at)
    values (old.id, old.version, old.data, old.created_by, coalesce(old.updated_at, now()))
    on conflict (project_id, version) do nothing;
  end if;

  insert into akbs_crm.dpr_project_revisions
    (project_id, version, data, project_creator, recorded_by, recorded_at)
  values (new.id, new.version, new.data, new.created_by, auth.uid(), coalesce(new.updated_at, now()))
  on conflict (project_id, version) do nothing;
  return new;
end;
$$;

revoke all on function akbs_crm.capture_dpr_project_revision() from public, anon, authenticated;

drop trigger if exists capture_dpr_project_revision on akbs_crm.dpr_projects;
create trigger capture_dpr_project_revision
after insert or update of version, data on akbs_crm.dpr_projects
for each row execute function akbs_crm.capture_dpr_project_revision();
