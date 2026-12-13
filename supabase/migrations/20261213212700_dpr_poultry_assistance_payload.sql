-- Project JSONB remains the canonical store and the installed DPR revision trigger captures edits.
-- Validate the shape on new saves without rewriting any existing project.
alter table akbs_crm.dpr_projects
  add constraint dpr_projects_poultry_assistance_shape
  check (not (data ? 'poultryAssistance') or jsonb_typeof(data->'poultryAssistance') = 'object')
  not valid;
