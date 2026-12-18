-- Incident response lifecycle: when the activity behind a finding happened, incident milestones,
-- and the response actions taken. Written without correlated subqueries so the in-memory demo
-- database can run it.

-- When the activity a finding describes happened (not when it was written or confirmed).
alter table findings add column if not exists occurred_at timestamptz;

-- How a timeline event's time was obtained: 'evidence' (entered or cited), 'derived' (from linked
-- records) or 'unverified' (no source time; the confirmation time stands in until someone fixes it).
alter table timeline_events add column if not exists time_basis text;

-- Incident milestones, used for reporting and time-to-detect/contain/recover metrics.
alter table incidents add column if not exists detected_at timestamptz;
alter table incidents add column if not exists reported_at timestamptz;
alter table incidents add column if not exists contained_at timestamptz;
alter table incidents add column if not exists eradicated_at timestamptz;
alter table incidents add column if not exists recovered_at timestamptz;
alter table incidents add column if not exists closed_at timestamptz;
alter table incidents add column if not exists lessons_learned text;

-- Containment, eradication, recovery, communication and decision log.
create table if not exists response_actions (
  id uuid primary key,
  incident_id uuid not null references incidents(id) on delete cascade,
  action_type text not null check (action_type in ('containment', 'eradication', 'recovery', 'communication', 'decision', 'other')),
  title text not null,
  description text,
  target text,
  status text not null check (status in ('planned', 'in_progress', 'done', 'failed', 'reverted')),
  performed_at timestamptz,
  performed_by_user_id uuid references users(id),
  created_by_user_id uuid not null references users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists response_actions_incident_idx on response_actions(incident_id, created_at desc);

-- Events promoted from confirmed findings so far were dated with the confirmation time.
update timeline_events set time_basis = 'unverified' where source_finding_id is not null and time_basis is null;
update timeline_events set time_basis = 'evidence' where source_finding_id is null and time_basis is null;
