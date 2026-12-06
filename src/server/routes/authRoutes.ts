import { Router } from "express";
import { z } from "zod";
import type { Database } from "../db/types.js";
import { AppError } from "../errors.js";
import { asyncHandler } from "../http.js";
import {
  clearSessionCookie,
  changeOwnPassword,
  getAuthenticatedUser,
  loginWithPassword,
  logout,
  setSessionCookie
} from "../services/authService.js";
import { listUserPermissions } from "../permissions/permissionService.js";
import { changePasswordSchema } from "../schemas/schemas.js";

const loginSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1)
});

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 10;
const loginAttempts = new Map<string, { count: number; resetAt: number; lastFailedAt: number }>();
const USERNAME_FREE_ATTEMPTS = 5;
const USERNAME_MAX_BACKOFF_MS = 60_000;
const LOGIN_CLEANUP_INTERVAL_MS = 60 * 1000;
const LOGIN_MAX_TRACKED_KEYS = 10_000;
let lastLoginCleanupAt = 0;

export function createAuthRoutes(database: Database) {
  const router = Router();

  router.post(
    "/login",
    asyncHandler(async (request, response) => {
      const payload = loginSchema.parse(request.body);
      const rateLimitKeys = loginRateLimitKeys(request.ip, payload.username);
      rateLimitKeys.forEach(checkLoginRateLimit);
      // Count the attempt as failed before awaiting, so parallel requests cannot all pass the check above
      // while the first ones are still verifying the password.
      rateLimitKeys.forEach(recordFailedLogin);
      const session = await loginWithPassword(database, payload);
      rateLimitKeys.forEach(clearFailedLogin);
      setSessionCookie(response, session.sessionId, session.expiresAt);
      response.json({ user: session.user });
    })
  );

  router.post(
    "/logout",
    asyncHandler(async (request, response) => {
      await logout(database, request);
      clearSessionCookie(response);
      response.status(204).send();
    })
  );

  router.get(
    "/me",
    asyncHandler(async (request, response) => {
      const user = await getAuthenticatedUser(request, database, { allowPasswordRotation: true });
      const permissions = await listUserPermissions(database, user);
      response.json({ user, permissions });
    })
  );

  router.post(
    "/change-password",
    asyncHandler(async (request, response) => {
      const user = await getAuthenticatedUser(request, database, { allowPasswordRotation: true });
      const payload = changePasswordSchema.parse(request.body);
      await changeOwnPassword(database, user, payload);
      clearSessionCookie(response);
      response.status(204).send();
    })
  );

  return router;
}

function loginRateLimitKeys(ip: string | undefined, username: string) {
  return [`ip:${ip ?? "unknown"}`, `username:${username.trim().toLowerCase()}`];
}

function checkLoginRateLimit(key: string) {
  cleanupLoginAttempts();
  const record = loginAttempts.get(key);
  if (!record) {
    return;
  }
  if (Date.now() >= record.resetAt) {
    loginAttempts.delete(key);
    return;
  }
  if (key.startsWith("username:")) {
    // Per-username backoff (capped) instead of a hard lockout, so strangers cannot lock an account for 15 minutes.
    const delay = record.count > USERNAME_FREE_ATTEMPTS
      ? Math.min(1000 * 2 ** (record.count - USERNAME_FREE_ATTEMPTS), USERNAME_MAX_BACKOFF_MS)
      : 0;
    if (Date.now() < record.lastFailedAt + delay) {
      throw new AppError(429, "Too many failed login attempts. Try again shortly.");
    }
    return;
  }
  if (record.count >= LOGIN_MAX_ATTEMPTS) {
    throw new AppError(429, "Too many failed login attempts. Try again later.");
  }
}

function cleanupLoginAttempts() {
  const now = Date.now();
  if (now - lastLoginCleanupAt < LOGIN_CLEANUP_INTERVAL_MS) {
    return;
  }
  lastLoginCleanupAt = now;
  for (const [key, record] of loginAttempts) {
    if (record.resetAt <= now) {
      loginAttempts.delete(key);
    }
  }
}

function recordFailedLogin(key: string) {
  const now = Date.now();
  const record = loginAttempts.get(key);
  if (!record || now >= record.resetAt) {
    if (loginAttempts.size >= LOGIN_MAX_TRACKED_KEYS) {
      const oldestKey = loginAttempts.keys().next().value;
      if (oldestKey) {
        loginAttempts.delete(oldestKey);
      }
    }
    loginAttempts.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS, lastFailedAt: now });
    return;
  }
  record.count += 1;
  record.lastFailedAt = now;
}

function clearFailedLogin(key: string) {
  loginAttempts.delete(key);
}
