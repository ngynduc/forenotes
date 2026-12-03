-- Findings confirmed before promotion existed get the timeline event they would have received.
-- The event reuses the finding's id, and updated_at stands in for the unrecorded confirmation time.
-- Written without correlated subqueries so the in-memory demo database can run it.
insert into timeline_events (
  id, incident_id, event_time, title, description, source, owner_user_id, created_by_user_id,
  event_role, source_finding_id
)
select id, incident_id, updated_at, title, description, 'Confirmed finding', owner_user_id,
       coalesce(created_by_user_id, owner_user_id), 'primary', id
from findings
where status = 'confirmed'
  and coalesce(created_by_user_id, owner_user_id) is not null
  and id not in (select source_finding_id from timeline_events where source_finding_id is not null)
on conflict do nothing;

insert into timeline_event_attack_tags (timeline_event_id, incident_id, attack_tag_id)
select e.id, t.incident_id, t.attack_tag_id
from finding_attack_tags t join timeline_events e on e.source_finding_id = t.finding_id
on conflict do nothing;

insert into timeline_event_custom_tags (timeline_event_id, incident_id, case_id, custom_tag_id)
select e.id, t.incident_id, t.case_id, t.custom_tag_id
from finding_custom_tags t join timeline_events e on e.source_finding_id = t.finding_id
on conflict do nothing;
