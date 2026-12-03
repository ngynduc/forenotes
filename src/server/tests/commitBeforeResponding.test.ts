import express from "express";
import type { AddressInfo } from "node:net";
import { describe, expect, it } from "vitest";
import { commitBeforeResponding } from "../db/transaction.js";

async function post(commit: () => Promise<void>, status = 201) {
  const calls: string[] = [];
  const app = express();
  app.post("/", (_request, response) => {
    commitBeforeResponding(
      response,
      async () => { await commit(); calls.push("commit"); },
      async () => { calls.push("rollback"); }
    );
    response.cookie("session", "x").status(status).json({ ok: true });
  });
  const server = app.listen(0);
  try {
    const response = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`, { method: "POST" });
    return { status: response.status, body: await response.json(), cookie: response.headers.get("set-cookie"), calls: [...calls] };
  } finally {
    server.close();
  }
}

describe("commitBeforeResponding", () => {
  it("answers only after the commit has finished", async () => {
    const result = await post(() => new Promise((resolve) => setTimeout(resolve, 100)));
    expect(result).toMatchObject({ status: 201, body: { ok: true }, calls: ["commit"] });
  });

  it("reports a failed commit as an error and drops the cookie", async () => {
    const result = await post(async () => { throw new Error("disk full"); });
    expect(result).toMatchObject({ status: 500, body: { error: "The change could not be saved." }, cookie: null });
  });

  it("rolls back an error response before sending it", async () => {
    expect(await post(async () => undefined, 400)).toMatchObject({ status: 400, calls: ["rollback"] });
  });
});
