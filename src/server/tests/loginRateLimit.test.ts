import request from "supertest";
import { describe, expect, it } from "vitest";
import { newDb } from "pg-mem";
import { createApp } from "../app.js";
import { runMigrations } from "../db/setup.js";

// Its own file: the login limiter is per process, and this test spends the IP's attempts.
describe("login rate limit", () => {
  it("counts parallel attempts, so a burst cannot get past the limit", async () => {
    const pool = new (newDb().adapters.createPg().Pool)();
    await runMigrations(pool);
    const app = createApp(pool);

    const responses = await Promise.all(
      Array.from({ length: 20 }, (_, index) =>
        request(app).post("/api/auth/login").send({ username: `nobody-${index}`, password: "wrong" })
      )
    );
    const statuses = responses.map((response) => response.status);
    expect(statuses.filter((status) => status === 401).length).toBeLessThanOrEqual(10);
    expect(statuses.filter((status) => status === 429).length).toBeGreaterThanOrEqual(10);
  });
});
