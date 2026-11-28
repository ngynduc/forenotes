import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import type { Database } from "./types.js";
import { bootstrapSecurityModel } from "./bootstrap.js";
import { withTransaction } from "./transaction.js";

// Baseline only the pre-tracking schema; new migrations must still execute.
const LEGACY_BASELINE_LAST_MIGRATION = "010_mcp_provenance.sql";

export async function runMigrations(database: Database) {
  const migrationsDir = path.resolve("src/server/db/migrations");
  const files = (await readdir(migrationsDir)).filter((file) => file.endsWith(".sql")).sort();

  await database.query(`
    create table if not exists schema_migrations (
      filename text primary key,
      applied_at timestamptz not null default now()
    )
  `);

  const existingSchema = await database.query("select 1 from information_schema.tables where table_name = 'users'");
  if (existingSchema.rowCount && existingSchema.rowCount > 0) {
    const recorded = await database.query<{ filename: string }>("select filename from schema_migrations");
    if (recorded.rowCount === 0) {
      for (const file of files.filter((filename) => filename <= LEGACY_BASELINE_LAST_MIGRATION)) {
        await database.query("insert into schema_migrations (filename) values ($1) on conflict do nothing", [file]);
      }
    }
  }

  for (const file of files) {
    const applied = await database.query("select 1 from schema_migrations where filename = $1", [file]);
    if (applied.rowCount && applied.rowCount > 0) {
      continue;
    }
    const sql = await readFile(path.join(migrationsDir, file), "utf8");
    await withTransaction(database, async (transaction) => {
      await transaction.query(sql);
      await transaction.query("insert into schema_migrations (filename) values ($1)", [file]);
    });
  }

  await ensureSearchIndexes(database);
  await bootstrapSecurityModel(database);
}

// ILIKE '%q%' search needs trigram indexes. Best effort: pg_trgm may be unavailable (managed DB privileges, in-memory demo/test DB).
const SEARCH_INDEXES: Array<[string, string]> = [
  ["findings", "title"], ["findings", "coalesce(description, '')"],
  ["timeline_events", "title"], ["timeline_events", "coalesce(description, '')"],
  ["tasks", "title"], ["tasks", "coalesce(description, '')"],
  ["indicators", "value"], ["indicators", "coalesce(description, '')"],
  ["queries", "name"], ["queries", "query_body"], ["queries", "coalesce(description, '')"]
];

async function ensureSearchIndexes(database: Database) {
  try {
    await database.query("create extension if not exists pg_trgm");
    for (const [table, expression] of SEARCH_INDEXES) {
      const name = `${table}_${expression.replace(/[^a-z_]/g, "")}_trgm_idx`;
      await database.query(`create index if not exists ${name} on ${table} using gin ((${expression}) gin_trgm_ops)`);
    }
  } catch (error) {
    process.stderr.write(`${JSON.stringify({ timestamp: new Date().toISOString(), event: "search_index_skipped", message: error instanceof Error ? error.message : String(error) })}\n`);
  }
}
