-- A confirmed finding is promoted to a timeline event; this links the event back to its finding.
alter table timeline_events
  add column if not exists source_finding_id uuid references findings(id) on delete set null;

create unique index if not exists timeline_events_source_finding_id_idx
  on timeline_events (source_finding_id)
  where source_finding_id is not null;
