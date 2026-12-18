import { filterDiscoveryRows, hasLikeWildcards, incidentSearchFields, likeContains } from "./discovery.js";
import { randomUUID } from "node:crypto";
import type { Database } from "../db/types.js";
import type { AuthenticatedUser } from "./authService.js";
import { AppError } from "../errors.js";
import { requireCaseMembership, requireIncidentMembership, requirePermission } from "../permissions/permissionService.js";
import { createAuditLog } from "./auditLogService.js";
import { createNotification, formatNotificationScope, getCaseNotificationScope } from "./notificationService.js";
import { syncCaseMembersToIncident } from "./membershipService.js";
import { withTransaction } from "../db/transaction.js";

interface IncidentMilestoneInput {
  detectedAt?: string | null;
  reportedAt?: string | null;
  containedAt?: string | null;
  eradicatedAt?: string | null;
  recoveredAt?: string | null;
  closedAt?: string | null;
}

interface CreateIncidentInput extends IncidentMilestoneInput {
  caseId: string;
  name: string;
  summary?: string;
  severity?: string;
  status: string;
  lessonsLearned?: string | null;
}

type UpdateIncidentInput = Partial<Omit<CreateIncidentInput, "caseId">>;

const MILESTONE_COLUMNS: Record<keyof IncidentMilestoneInput, string> = {
  detectedAt: "detected_at",
  reportedAt: "reported_at",
  containedAt: "contained_at",
  eradicatedAt: "eradicated_at",
  recoveredAt: "recovered_at",
  closedAt: "closed_at"
};

// Entering a phase records when it was reached, unless someone already entered that time.
// Later phases imply the earlier ones, so closing an incident also stamps containment when it is missing.
const STATUS_MILESTONES: Record<string, Array<keyof IncidentMilestoneInput>> = {
  open: [],
  contained: ["containedAt"],
  eradicated: ["containedAt", "eradicatedAt"],
  recovered: ["containedAt", "eradicatedAt", "recoveredAt"],
  closed: ["closedAt"]
};

const INCIDENT_COLUMNS = `i.id, i.case_id, i.name, i.summary, i.severity, i.status, i.created_at, i.updated_at,
  i.detected_at, i.reported_at, i.contained_at, i.eradicated_at, i.recovered_at, i.closed_at, i.lessons_learned`;

/** Milestone values to store: explicit input wins, then the existing value, then a status-change default. */
export function resolveIncidentMilestones(
  existing: Record<string, unknown> | null,
  input: IncidentMilestoneInput,
  nextStatus: string,
  now: string
) {
  const values: Record<string, unknown> = {};
  for (const [key, column] of Object.entries(MILESTONE_COLUMNS) as Array<[keyof IncidentMilestoneInput, string]>) {
    values[column] = input[key] !== undefined ? input[key] : existing?.[column] ?? null;
  }
  const statusChanged = !existing || existing.status !== nextStatus;
  if (statusChanged) {
    for (const key of STATUS_MILESTONES[nextStatus] ?? []) {
      const column = MILESTONE_COLUMNS[key];
      if (values[column] === null || values[column] === undefined) values[column] = now;
    }
  }
  if (!existing && (values.detected_at === null || values.detected_at === undefined)) {
    values.detected_at = now;
  }
  return values;
}

function milestoneParams(values: Record<string, unknown>) {
  return Object.values(MILESTONE_COLUMNS).map((column) => values[column] ?? null);
}

export async function listIncidentsForCase(database: Database, userId: string, caseId: string) {
  await requireCaseMembership(database, userId, caseId);

  const result = await database.query(
    `
      select ${INCIDENT_COLUMNS}
      from incidents i
      inner join incident_members im on im.incident_id = i.id
      where i.case_id = $1 and im.user_id = $2
      order by i.created_at desc
    `,
    [caseId, userId]
  );

  return result.rows;
}

/** Discovery listing with filtering and paging done in SQL. */
export async function listIncidentsPageForCase(
  database: Database, userId: string, caseId: string, input: { query?: string; limit: number; offset: number }
) {
  await requireCaseMembership(database, userId, caseId);
  if (hasLikeWildcards(input.query)) {
    const matches = filterDiscoveryRows(await listIncidentsForCase(database, userId, caseId), input.query, incidentSearchFields);
    return { rows: matches.slice(input.offset, input.offset + input.limit), total: matches.length };
  }
  const pattern = likeContains(input.query);
  const filter = `where i.case_id = $1 and im.user_id = $2 and ($3::text is null or i.name ilike $3 or coalesce(i.summary, '') ilike $3)`;
  const [rows, total] = await Promise.all([
    database.query(
      `select ${INCIDENT_COLUMNS}
       from incidents i inner join incident_members im on im.incident_id = i.id
       ${filter}
       order by i.created_at desc limit $4 offset $5`,
      [caseId, userId, pattern, input.limit, input.offset]
    ),
    database.query<{ total: number }>(
      `select count(*)::int as total from incidents i inner join incident_members im on im.incident_id = i.id ${filter}`,
      [caseId, userId, pattern]
    )
  ]);
  return { rows: rows.rows, total: total.rows[0]?.total ?? 0 };
}

export async function createIncident(database: Database, user: AuthenticatedUser, input: CreateIncidentInput) {
  await requirePermission(database, user, "incident:create");
  await requireCaseMembership(database, user.id, input.caseId);

  return withTransaction(database, async (transaction) => {
    const incidentId = randomUUID();
    const milestones = resolveIncidentMilestones(null, input, input.status, new Date().toISOString());
    await transaction.query(
    `
      insert into incidents (
        id, case_id, name, summary, severity, status, created_by_user_id,
        detected_at, reported_at, contained_at, eradicated_at, recovered_at, closed_at, lessons_learned
      )
      values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
    `,
    [
      incidentId, input.caseId, input.name, input.summary ?? null, input.severity ?? null, input.status, user.id,
      ...milestoneParams(milestones), input.lessonsLearned ?? null
    ]
    );

    await syncCaseMembersToIncident(transaction, input.caseId, incidentId, user.id);

    await createAuditLog(transaction, {
    actorUserId: user.id,
    caseId: input.caseId,
    incidentId,
    action: "incident.create",
    entityType: "incident",
    entityId: incidentId,
    afterJson: input
    });

    const scope = await getCaseNotificationScope(transaction, input.caseId);
    const members = await transaction.query<{ user_id: string }>(
      "select user_id from incident_members where incident_id = $1", [incidentId]
    );
    for (const member of members.rows) {
      await createNotification(transaction, {
        recipientUserId: member.user_id,
        caseId: input.caseId,
        incidentId,
        actorUserId: user.id,
        eventType: "incident.created",
        title: `Incident created: ${input.name}`,
        body: formatNotificationScope(scope),
        entityType: "incident",
        entityId: incidentId
      });
    }

    const result = await transaction.query("select * from incidents where id = $1", [incidentId]);
    if (result.rowCount === 0) {
      throw new AppError(500, "Incident creation failed");
    }

    return result.rows[0];
  });
}

export async function updateIncident(
  database: Database,
  user: AuthenticatedUser,
  incidentId: string,
  input: UpdateIncidentInput
) {
  await requirePermission(database, user, "incident:update");
  await requireIncidentMembership(database, user.id, incidentId);

  return withTransaction(database, async (transaction) => {
    const existing = await transaction.query("select * from incidents where id = $1", [incidentId]);
    if (existing.rowCount === 0) {
      throw new AppError(404, "Incident not found");
    }

  const status = input.status ?? existing.rows[0].status;
  const next = {
    ...existing.rows[0],
    name: input.name ?? existing.rows[0].name,
    summary: input.summary ?? existing.rows[0].summary,
    severity: input.severity ?? existing.rows[0].severity,
    status,
    ...resolveIncidentMilestones(existing.rows[0], input, status, new Date().toISOString()),
    lessons_learned: input.lessonsLearned !== undefined ? input.lessonsLearned : existing.rows[0].lessons_learned
  };

    await transaction.query(
    `
      update incidents
      set name = $2, summary = $3, severity = $4, status = $5,
          detected_at = $6, reported_at = $7, contained_at = $8, eradicated_at = $9, recovered_at = $10, closed_at = $11,
          lessons_learned = $12, updated_at = now()
      where id = $1
    `,
    [incidentId, next.name, next.summary, next.severity, next.status, ...milestoneParams(next), next.lessons_learned]
  );

    await createAuditLog(transaction, {
    actorUserId: user.id,
    caseId: existing.rows[0].case_id,
    incidentId,
    action: "incident.update",
    entityType: "incident",
    entityId: incidentId,
    beforeJson: existing.rows[0],
    afterJson: next
  });

    const result = await transaction.query("select * from incidents where id = $1", [incidentId]);
    return result.rows[0];
  });
}
