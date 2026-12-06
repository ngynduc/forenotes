import type { ServerResponse } from "node:http";
import type { Database, DatabaseClient } from "./types.js";
import { AsyncLocalStorage } from "node:async_hooks";

interface TransactionState {
  client: DatabaseClient;
  /** Set once the transaction is settled and its client released; later queries must not reach the pool client. */
  closed?: boolean;
  afterCommit: Array<() => void>;
  afterRollback: Array<() => void>;
}

const requestTransaction = new AsyncLocalStorage<TransactionState>();

export function afterTransactionCommit(callback: () => void) {
  const transaction = requestTransaction.getStore();
  if (transaction) transaction.afterCommit.push(callback);
  else callback();
}

export function afterTransactionRollback(callback: () => void) {
  requestTransaction.getStore()?.afterRollback.push(callback);
}

export function createRequestScopedDatabase(database: Database): Database {
  return {
    query<T extends import("pg").QueryResultRow = import("pg").QueryResultRow>(text: string, params?: unknown[]) {
      const transaction = requestTransaction.getStore();
      if (transaction?.closed) {
        // The request was settled early (for example the client disconnected): its connection is back in the
        // pool and may belong to another request, so the handler's remaining work must not run.
        return Promise.reject(new Error("Request transaction already settled"));
      }
      return (transaction?.client ?? database).query<T>(text, params);
    },
    acquireClient: database.connect ? () => database.connect!() : undefined
  };
}

export async function runRequestTransaction(
  database: Database,
  next: () => void,
  onComplete: (commit: () => Promise<void>, rollback: () => Promise<void>) => void
) {
  if (!database.connect) {
    next();
    return;
  }

  const client = await database.connect();
  await client.query("begin");
  const state: TransactionState = { client, afterCommit: [], afterRollback: [] };
  let completed = false;
  const finish = async (commit: boolean) => {
    if (completed) {
      return;
    }
    completed = true;
    // Close before the first await so queries issued while commit/rollback runs cannot slip in.
    state.closed = true;
    let committed = false;
    try {
      await client.query(commit ? "commit" : "rollback");
      committed = commit;
      if (commit) requestTransaction.exit(() => state.afterCommit.forEach((callback) => callback()));
    } finally {
      if (!committed) requestTransaction.exit(() => state.afterRollback.forEach((callback) => callback()));
      client.release();
    }
  };

  requestTransaction.run(state, () => {
    onComplete(() => finish(true), () => finish(false));
    next();
  });
}

/**
 * Settles the request transaction before the response leaves, so a client never sees a success
 * that is not yet visible (or never committed). Writes must answer through end(), not stream.
 */
export function commitBeforeResponding(response: ServerResponse, commit: () => Promise<void>, rollback: () => Promise<void>) {
  let settled: Promise<void> | undefined;
  const settle = (shouldCommit: boolean) => (settled ??= shouldCommit ? commit() : rollback());
  const end = response.end.bind(response) as (...args: unknown[]) => ServerResponse;
  response.end = ((...args: unknown[]) => {
    settle(response.statusCode < 400).then(
      () => end(...args),
      (error: unknown) => {
        process.stderr.write(`${JSON.stringify({ timestamp: new Date().toISOString(), event: "transaction_failed", message: error instanceof Error ? error.message : String(error) })}\n`);
        const body = JSON.stringify({ error: "The change could not be saved.", details: null });
        response.statusCode = 500;
        response.removeHeader("Set-Cookie");
        response.removeHeader("ETag");
        response.setHeader("Content-Type", "application/json; charset=utf-8");
        response.setHeader("Content-Length", Buffer.byteLength(body));
        end(body);
      }
    );
    return response;
  }) as ServerResponse["end"];
  // The client left before an answer was produced.
  response.once("close", () => void settle(false).catch(() => undefined));
}

export async function withTransaction<T>(database: Database, work: (client: DatabaseClient) => Promise<T>) {
  if (!database.connect) {
    return work(database);
  }

  const client = await database.connect();
  const state: TransactionState = { client, afterCommit: [], afterRollback: [] };
  let committed = false;
  try {
    await client.query("begin");
    // Expose only query: pg clients also have connect(), but cannot be reconnected.
    const transaction: DatabaseClient = { query: client.query.bind(client) };
    const result = await requestTransaction.run(state, () => work(transaction));
    await client.query("commit");
    committed = true;
    requestTransaction.exit(() => state.afterCommit.forEach((callback) => callback()));
    return result;
  } catch (error) {
    if (!committed) {
      try {
        await client.query("rollback");
      } finally {
        requestTransaction.exit(() => state.afterRollback.forEach((callback) => callback()));
      }
    }
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Runs a burst of read queries on one pooled connection instead of one connection per query.
 * Inside a request transaction the transaction's client is already a single connection.
 */
export async function withReadConnection<T>(database: Database, work: (client: DatabaseClient) => Promise<T>) {
  const acquire = requestTransaction.getStore() ? undefined : (database.acquireClient ?? database.connect)?.bind(database);
  if (!acquire) {
    return work(database);
  }
  const client = await acquire();
  // pg deprecates overlapping queries on one client; queue them so Promise.all callers stay valid.
  let tail: Promise<unknown> = Promise.resolve();
  const queued: DatabaseClient = {
    query: ((text: string, params?: unknown[]) => {
      const run = tail.then(() => client.query(text, params));
      tail = run.catch(() => undefined);
      return run;
    }) as DatabaseClient["query"]
  };
  try {
    return await work(queued);
  } finally {
    client.release();
  }
}
