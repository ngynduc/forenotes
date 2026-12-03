create index if not exists audit_logs_case_created_idx on audit_logs(case_id, created_at desc);
create index if not exists audit_logs_incident_created_idx on audit_logs(incident_id, created_at desc);
create index if not exists audit_logs_created_idx on audit_logs(created_at desc);
