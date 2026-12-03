import { caseSearchFields, filterDiscoveryRows, hasLikeWildcards, likeContains } from "./discovery.js";
import { randomUUID } from "node:crypto";
import type { Database } from "../db/types.js";
import type { AuthenticatedUser } from "./authService.js";
import type { CaseMemberRole } from "../../shared/domain.js";
import { AppError } from "../errors.js";
import { requireCasePermission, requirePermission } from "../permissions/permissionService.js";
import { createNotification } from "./notificationService.js";
import { createAuditLog } from "./auditLogService.js";
import { withTransaction } from "../db/transaction.js";

interface CreateCaseInput {
  caseName: string;
  clientName?: string;
  startDate?: string;
  endDate?: string;
  status: string;
  summary?: string;
  members?: Array<{ userId: string; caseRole: CaseMemberRole }>;
}

export async function listCases(database: Database, userId: string) {
  const result = await database.query(
    `
      select
        c.id,
        c.case_name,
        c.client_name,
        c.start_date,
        c.end_date,
        c.status,
        c.summary,
        c.created_at,
        c.updated_at,
        cm.case_role as user_case_role,
        count(i.id) filter (where i.status <> 'closed')::int as active_incidents
      from cases c
      inner join case_members cm on cm.case_id = c.id
      left join incidents i on i.case_id = c.id
      where cm.user_id = $1
      group by
        c.id,
        c.case_name,
        c.client_name,
        c.start_date,
        c.end_date,
        c.status,
        c.summary,
        c.created_at,
        c.updated_at,
        cm.case_role
      order by c.updated_at desc
    `,
    [userId]
  );

  return result.rows;
}

/** Discovery listing with filtering and paging done in SQL. */
export async function listCasesPage(database: Database, userId: string, input: { query?: string; limit: number; offset: number }) {
  if (hasLikeWildcards(input.query)) {
    // The in-memory demo database ignores LIKE escapes; filter literally in JS for these rare queries.
    const matches = filterDiscoveryRows(await listCases(database, userId), input.query, caseSearchFields);
    return { rows: matches.slice(input.offset, input.offset + input.limit), total: matches.length };
  }
  const pattern = likeContains(input.query);
  const filter = `where cm.user_id = $1 and ($2::text is null or c.case_name ilike $2 or coalesce(c.client_name, '') ilike $2 or coalesce(c.summary, '') ilike $2)`;
  const [rows, total] = await Promise.all([
    database.query(
      `select c.id, c.case_name, c.client_name, c.start_date, c.end_date, c.status, c.summary, c.created_at, c.updated_at, cm.case_role as user_case_role
       from cases c inner join case_members cm on cm.case_id = c.id
       ${filter}
       order by c.updated_at desc limit $3 offset $4`,
      [userId, pattern, input.limit, input.offset]
    ),
    database.query<{ total: number }>(
      `select count(*)::int as total from cases c inner join case_members cm on cm.case_id = c.id ${filter}`,
      [userId, pattern]
    )
  ]);
  return { rows: rows.rows, total: total.rows[0]?.total ?? 0 };
}

export async function createCase(database: Database, user: AuthenticatedUser, input: CreateCaseInput) {
  await requirePermission(database, user, "case:create");

  const initialMembers = (input.members ?? []).filter((member) => member.userId !== user.id);
  for (const member of initialMembers) {
    const userResult = await database.query("select 1 from users where id = $1 and status = 'active'", [member.userId]);
    if (userResult.rowCount === 0) {
      throw new AppError(404, "Case member user not found");
    }
  }

  return withTransaction(database, async (transaction) => {
    const caseId = randomUUID();
    await transaction.query(
    `
      insert into cases (id, case_name, client_name, start_date, end_date, status, summary, created_by_user_id)
      values ($1, $2, $3, $4, $5, $6, $7, $8)
    `,
    [caseId, input.caseName, input.clientName ?? null, input.startDate ?? null, input.endDate ?? null, input.status, input.summary ?? null, user.id]
    );

    await transaction.query(
    `
      insert into case_members (case_id, user_id, case_role, added_by_user_id)
      values ($1, $2, $3, $4)
      on conflict do nothing
    `,
    [caseId, user.id, "commander", user.id]
    );

    for (const member of initialMembers) {
      await transaction.query(
      `
        insert into case_members (case_id, user_id, case_role, added_by_user_id)
        values ($1, $2, $3, $4)
      `,
      [caseId, member.userId, member.caseRole ?? "analyst", user.id]
      );
    }

    await createAuditLog(transaction, {
    actorUserId: user.id,
    caseId,
    action: "case.create",
    entityType: "case",
    entityId: caseId,
    afterJson: input
    });

    for (const member of initialMembers) {
      await createNotification(transaction, {
        recipientUserId: member.userId, actorUserId: user.id, caseId,
        eventType: "case.member_added", title: "Added to case",
        body: `You were added to Case: ${input.caseName}`, entityType: "case", entityId: caseId
      });
    }

    const result = await transaction.query("select * from cases where id = $1", [caseId]);
    return result.rows[0];
  });
}

export async function updateCase(
  database: Database,
  user: AuthenticatedUser,
  caseId: string,
  input: Partial<CreateCaseInput>
) {
  await requireCasePermission(database, user, caseId, "case:update");
  return withTransaction(database, async (transaction) => {
    const existing = await transaction.query("select * from cases where id = $1", [caseId]);
    if (existing.rowCount === 0) {
      throw new AppError(404, "Case not found");
    }

  const next = {
    ...existing.rows[0],
    case_name: input.caseName ?? existing.rows[0].case_name,
    client_name: input.clientName ?? existing.rows[0].client_name,
    start_date: input.startDate ?? existing.rows[0].start_date,
    end_date: input.endDate ?? existing.rows[0].end_date,
    status: input.status ?? existing.rows[0].status,
    summary: input.summary ?? existing.rows[0].summary
  };

    await transaction.query(
    `
      update cases
      set case_name = $2, client_name = $3, start_date = $4, end_date = $5, status = $6, summary = $7, updated_at = now()
      where id = $1
    `,
    [caseId, next.case_name, next.client_name, next.start_date, next.end_date, next.status, next.summary]
  );

    await createAuditLog(transaction, {
    actorUserId: user.id,
    caseId,
    action: "case.update",
    entityType: "case",
    entityId: caseId,
    beforeJson: existing.rows[0],
    afterJson: next
  });

    const result = await transaction.query("select * from cases where id = $1", [caseId]);
    return result.rows[0];
  });
}
