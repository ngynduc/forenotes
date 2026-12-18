import { randomUUID } from "node:crypto";
import type { Database } from "../db/types.js";
import type { AuthenticatedUser } from "./authService.js";
import { AppError } from "../errors.js";
import { requireIncidentMembership, requirePermission } from "../permissions/permissionService.js";
import { createAuditLog } from "./auditLogService.js";

/**
 * Response actions record what responders did about an incident (containment, eradication,
 * recovery), who they told, and what they decided. Findings say what happened; this log says
 * what was done about it and when.
 */
export interface ResponseActionInput {
  actionType: string;
  title: string;
  description?: string;
  target?: string;
  status: string;
  performedAt?: string | null;
  performedByUserId?: string | null;
}

const SELECT_ACTIONS = `
  select ra.*,
    performer.display_name as performed_by_display_name,
    creator.display_name as creator_display_name
  from response_actions ra
  inner join users creator on creator.id = ra.created_by_user_id
  left join users performer on performer.id = ra.performed_by_user_id`;

export async function listResponseActions(database: Database, userId: string, incidentId: string) {
  await requireIncidentMembership(database, userId, incidentId);
  const result = await database.query(
    `${SELECT_ACTIONS} where ra.incident_id = $1 order by coalesce(ra.performed_at, ra.created_at) desc, ra.created_at desc`,
    [incidentId]
  );
  return result.rows;
}

export async function createResponseAction(
  database: Database,
  user: AuthenticatedUser,
  incidentId: string,
  input: ResponseActionInput
) {
  await requirePermission(database, user, "response_action:create");
  await requireIncidentMembership(database, user.id, incidentId);
  if (input.performedByUserId) {
    await requireIncidentMembership(database, input.performedByUserId, incidentId);
  }
  const performedAt = input.performedAt ?? (input.status === "done" ? new Date().toISOString() : null);
  const performedBy = input.performedByUserId !== undefined ? input.performedByUserId : input.status === "done" ? user.id : null;
  const id = randomUUID();
  await database.query(
    `insert into response_actions (
       id, incident_id, action_type, title, description, target, status, performed_at, performed_by_user_id, created_by_user_id
     ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [id, incidentId, input.actionType, input.title, input.description ?? null, input.target ?? null, input.status, performedAt, performedBy, user.id]
  );
  const created = await getResponseAction(database, incidentId, id);
  await createAuditLog(database, {
    actorUserId: user.id,
    incidentId,
    action: "response_action.create",
    entityType: "response_action",
    entityId: id,
    afterJson: created
  });
  return created;
}

export async function updateResponseAction(
  database: Database,
  user: AuthenticatedUser,
  incidentId: string,
  actionId: string,
  input: Partial<ResponseActionInput>
) {
  await requirePermission(database, user, "response_action:update");
  await requireIncidentMembership(database, user.id, incidentId);
  const existing = await getResponseAction(database, incidentId, actionId);
  if (input.performedByUserId) {
    await requireIncidentMembership(database, input.performedByUserId, incidentId);
  }
  const status = input.status ?? String(existing.status);
  const becameDone = status === "done" && existing.status !== "done";
  const next = {
    action_type: input.actionType ?? existing.action_type,
    title: input.title ?? existing.title,
    description: input.description ?? existing.description,
    target: input.target ?? existing.target,
    status,
    performed_at: input.performedAt !== undefined
      ? input.performedAt
      : existing.performed_at ?? (becameDone ? new Date().toISOString() : null),
    performed_by_user_id: input.performedByUserId !== undefined
      ? input.performedByUserId
      : existing.performed_by_user_id ?? (becameDone ? user.id : null)
  };
  await database.query(
    `update response_actions
     set action_type = $3, title = $4, description = $5, target = $6, status = $7,
         performed_at = $8, performed_by_user_id = $9, updated_at = now()
     where id = $1 and incident_id = $2`,
    [actionId, incidentId, next.action_type, next.title, next.description, next.target, next.status, next.performed_at, next.performed_by_user_id]
  );
  const updated = await getResponseAction(database, incidentId, actionId);
  await createAuditLog(database, {
    actorUserId: user.id,
    incidentId,
    action: "response_action.update",
    entityType: "response_action",
    entityId: actionId,
    beforeJson: existing,
    afterJson: updated
  });
  return updated;
}

export async function deleteResponseAction(database: Database, user: AuthenticatedUser, incidentId: string, actionId: string) {
  await requirePermission(database, user, "response_action:delete");
  await requireIncidentMembership(database, user.id, incidentId);
  const existing = await getResponseAction(database, incidentId, actionId);
  await database.query("delete from response_actions where id = $1 and incident_id = $2", [actionId, incidentId]);
  await createAuditLog(database, {
    actorUserId: user.id,
    incidentId,
    action: "response_action.delete",
    entityType: "response_action",
    entityId: actionId,
    beforeJson: existing
  });
}

async function getResponseAction(database: Database, incidentId: string, actionId: string) {
  const result = await database.query(`${SELECT_ACTIONS} where ra.id = $1 and ra.incident_id = $2`, [actionId, incidentId]);
  if (!result.rowCount) {
    throw new AppError(404, "Response action not found");
  }
  return result.rows[0] as Record<string, unknown>;
}
