import express from "express";
import type { Request, Response, NextFunction } from "express";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { ZodError } from "zod";
import type { Database } from "./db/types.js";
import { pool } from "./db/pool.js";
import { isAppError } from "./errors.js";
import { createRoutes } from "./routes/index.js";
import { createRequestScopedDatabase, runRequestTransaction } from "./db/transaction.js";
import { env } from "./env.js";
import { createMcpHttpHandler, type McpHttpConfig } from "./mcp/mcpHttpHandler.js";
import { createAccessLogger, type AccessLogWriter } from "./middleware/accessLog.js";
import { requireIncidentMembership } from "./permissions/permissionService.js";
import { getAuthenticatedUser } from "./services/authService.js";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const clientDistDir = path.resolve(currentDir, "../client");

const UPLOAD_ROUTE = /^\/api\/incidents\/([^/]+)\/(?:report-images|tasks\/[^/]+\/notes\/images)\/?$/;
const LONG_READ_ONLY_ROUTE = /\/(reports\/(chat|generate)|llm-settings\/test)$/;

export function createApp(
  database: Database = pool,
  options: { mcp?: McpHttpConfig; accessLogWriter?: AccessLogWriter } = {}
) {
  const app = express();
  app.disable("x-powered-by");
  if (env.TRUST_PROXY) {
    const hops = Number(env.TRUST_PROXY);
    app.set("trust proxy", env.TRUST_PROXY === "true" ? true : Number.isInteger(hops) ? hops : env.TRUST_PROXY);
  }
  app.use(createAccessLogger(options.accessLogWriter));
  app.use(securityHeaders);
  const mcpConfig = options.mcp ?? {
    enabled: env.FORENOTES_MCP_ENABLED,
    publicUrl: env.FORENOTES_MCP_PUBLIC_URL,
    allowedOrigins: env.FORENOTES_MCP_ALLOWED_ORIGINS
  };
  app.all("/mcp", createMcpHttpHandler(database, mcpConfig));
  // Saved reports include both generated Markdown and the incident context.
  app.use(
    "/api/incidents/:incidentId/reports",
    async (request, _response, next) => {
      if (!["POST", "PATCH", "PUT"].includes(request.method) || !request.is("application/json")) {
        next();
        return;
      }
      try {
        const user = await getAuthenticatedUser(request, database);
        await requireIncidentMembership(database, user.id, request.params.incidentId);
        next();
      } catch (error) {
        next(error);
      }
    },
    express.json({ limit: "50mb" })
  );
  // Image uploads: authenticate and read the body before the request transaction opens, so slow
  // anonymous uploads cannot pin pool connections. Later raw() parsers skip an already-read body.
  app.use(
    UPLOAD_ROUTE,
    async (request, _response, next) => {
      if (request.method !== "POST") {
        next();
        return;
      }
      try {
        const user = await getAuthenticatedUser(request, database);
        const incidentId = UPLOAD_ROUTE.exec(request.originalUrl.split("?")[0])?.[1] ?? "";
        await requireIncidentMembership(database, user.id, incidentId);
        next();
      } catch (error) {
        next(error);
      }
    },
    express.raw({ type: "image/*", limit: "10mb" })
  );
  app.use(express.json());
  app.get("/api/health", async (_request, response) => {
    try {
      await database.query("select 1");
      response.json({ ok: true });
    } catch {
      response.status(503).json({ ok: false, error: "Database unavailable" });
    }
  });

  const requestDatabase = createRequestScopedDatabase(database);
  app.use(async (request, response, next) => {
    // These routes are read-only and wait on the LLM for minutes; a transaction would pin a pool connection meanwhile.
    if (["GET", "HEAD", "OPTIONS"].includes(request.method) || LONG_READ_ONLY_ROUTE.test(request.path)) {
      next();
      return;
    }
    try {
      await runRequestTransaction(database, next, (commit, rollback) => {
        let settled = false;
        const complete = (shouldCommit: boolean) => {
          if (settled) {
            return;
          }
          settled = true;
          void (shouldCommit ? commit() : rollback());
        };
        response.once("finish", () => complete(response.statusCode < 400));
        response.once("close", () => complete(false));
      });
    } catch (error) {
      next(error);
    }
  });
  app.use(createRoutes(requestDatabase));
  app.use(express.static(clientDistDir));
  app.get("/{*path}", (_request, response) => {
    response.sendFile(path.join(clientDistDir, "index.html"));
  });

  app.use((error: unknown, _request: Request, response: Response, _next: NextFunction) => {
    if (error instanceof ZodError) {
      response.status(400).json({
        error: "Validation failed",
        details: error.flatten()
      });
      return;
    }

    if (isAppError(error)) {
      response.status(error.statusCode).json({
        error: error.message,
        details: error.details ?? null
      });
      return;
    }

    if (error instanceof Error && "type" in error && error.type === "entity.too.large") {
      response.status(413).json({
        error: "Request body too large",
        details: null
      });
      return;
    }

    response.status(500).json({
      error: "Internal server error"
    });
  });

  return app;
}

function securityHeaders(_request: Request, response: Response, next: NextFunction) {
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("X-Frame-Options", "DENY");
  response.setHeader("Referrer-Policy", "no-referrer");
  response.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  response.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  response.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'"
  );
  next();
}
