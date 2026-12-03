import { config } from "dotenv";
import { z } from "zod";

config();

const envSchema = z.object({
  APP_HOST: z.string().trim().min(1).default("0.0.0.0"),
  APP_PORT: z.coerce.number().int().positive().optional(),
  PORT: z.coerce.number().int().positive().optional(),
  DATABASE_URL: z.string().default("postgres://postgres:postgres@127.0.0.1:5432/forenotes"),
  DB_POOL_MAX: z.coerce.number().int().positive().default(20),
  DB_STATEMENT_TIMEOUT_MS: z.coerce.number().int().positive().default(60_000),
  LLM_TIMEOUT_MS: z.coerce.number().int().positive().default(180_000),
  FORENOTES_BOOTSTRAP_ADMIN_USERNAME: z.string().trim().min(1).default("admin"),
  FORENOTES_BOOTSTRAP_ADMIN_EMAIL: z.string().email().default("admin@example.com"),
  FORENOTES_BOOTSTRAP_ADMIN_DISPLAY_NAME: z.string().trim().min(1).default("Bootstrap Admin"),
  FORENOTES_BOOTSTRAP_ADMIN_PASSWORD: z.string().min(1).default("ChangeMe123!"),
  FORENOTES_BOOTSTRAP_ADMIN_TEMPORARY: z
    .enum(["0", "1", "true", "false"])
    .optional()
    .transform((value) => value !== "0" && value !== "false")
    .default(true),
  SECURE_SESSION_COOKIES: z
    .enum(["0", "1", "true", "false"])
    .optional()
    .transform((value) => value === "1" || value === "true")
    .default(false),
  // Express "trust proxy" value: hop count (e.g. "1"), "true", or a subnet/IP list. Unset = do not trust X-Forwarded-For.
  TRUST_PROXY: z.string().trim().optional(),
  FORENOTES_ALLOW_HEADER_AUTH: z
    .enum(["0", "1", "true", "false"])
    .optional()
    .transform((value) => value === "1" || value === "true")
    .default(false),
  FORENOTES_DEMO_MODE: z
    .enum(["0", "1", "true", "false"])
    .optional()
    .transform((value) => value === "1" || value === "true")
    .default(false),
  FORENOTES_LLM_SECRET_KEY: z.string().optional(),
  FORENOTES_MCP_ENABLED: z
    .enum(["0", "1", "true", "false"])
    .optional()
    .transform((value) => value === "1" || value === "true")
    .default(false),
  FORENOTES_MCP_PUBLIC_URL: z.preprocess(
    (value) => typeof value === "string" && value.trim() === "" ? undefined : value,
    z.string().url().optional()
  ),
  FORENOTES_MCP_ALLOWED_ORIGINS: z.string().default("")
}).superRefine((value, context) => {
  if (process.env.NODE_ENV !== "production") {
    return;
  }

  if (!process.env.DATABASE_URL?.trim()) {
    context.addIssue({
      code: "custom",
      message: "Production DATABASE_URL is required.",
      path: ["DATABASE_URL"]
    });
  }

  if (value.FORENOTES_ALLOW_HEADER_AUTH) {
    context.addIssue({
      code: "custom",
      message: "FORENOTES_ALLOW_HEADER_AUTH cannot be enabled when NODE_ENV=production.",
      path: ["FORENOTES_ALLOW_HEADER_AUTH"]
    });
  }

  if (value.FORENOTES_DEMO_MODE || process.env.FORENOTES_SEED_DEV_USERS === "1") {
    context.addIssue({
      code: "custom",
      message: "Demo mode and development user seeding cannot be enabled when NODE_ENV=production.",
      path: ["FORENOTES_DEMO_MODE"]
    });
  }

  if (!process.env.FORENOTES_BOOTSTRAP_ADMIN_PASSWORD?.trim()) {
    context.addIssue({
      code: "custom",
      message: "Production FORENOTES_BOOTSTRAP_ADMIN_PASSWORD is required.",
      path: ["FORENOTES_BOOTSTRAP_ADMIN_PASSWORD"]
    });
  } else if (value.FORENOTES_BOOTSTRAP_ADMIN_PASSWORD === "ChangeMe123!" || value.FORENOTES_BOOTSTRAP_ADMIN_PASSWORD.length < 12) {
    context.addIssue({
      code: "custom",
      message: "Production bootstrap admin password must be changed and at least 12 characters.",
      path: ["FORENOTES_BOOTSTRAP_ADMIN_PASSWORD"]
    });
  }

  if (isDefaultDatabaseUrl(value.DATABASE_URL)) {
    context.addIssue({
      code: "custom",
      message: "Production DATABASE_URL must not use checked-in default credentials.",
      path: ["DATABASE_URL"]
    });
  }

  if (!value.FORENOTES_LLM_SECRET_KEY || value.FORENOTES_LLM_SECRET_KEY.length < 32) {
    context.addIssue({
      code: "custom",
      message: "Production requires FORENOTES_LLM_SECRET_KEY with at least 32 characters.",
      path: ["FORENOTES_LLM_SECRET_KEY"]
    });
  }

  if (value.FORENOTES_MCP_ENABLED) {
    if (!value.FORENOTES_MCP_PUBLIC_URL) {
      context.addIssue({ code: "custom", message: "FORENOTES_MCP_PUBLIC_URL is required when MCP is enabled.", path: ["FORENOTES_MCP_PUBLIC_URL"] });
    } else if (!value.FORENOTES_MCP_PUBLIC_URL.startsWith("https://")) {
      context.addIssue({ code: "custom", message: "Production MCP public URL must use HTTPS.", path: ["FORENOTES_MCP_PUBLIC_URL"] });
    }
  }
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  const details = parsedEnv.error.issues
    .map((issue) => `${issue.path.join(".") || "environment"}: ${issue.message}`)
    .join("\n");
  throw new Error(`Invalid Forenotes environment:\n${details}`);
}

export const env = {
  ...parsedEnv.data,
  PORT: parsedEnv.data.APP_PORT ?? parsedEnv.data.PORT ?? 8787,
  FORENOTES_MCP_ALLOWED_ORIGINS: parsedEnv.data.FORENOTES_MCP_ALLOWED_ORIGINS
    .split(",").map((value) => value.trim()).filter(Boolean)
};

function isDefaultDatabaseUrl(value: string) {
  return /postgres:\/\/(?:postgres:postgres|forenotes:forenotes)@/i.test(value);
}
