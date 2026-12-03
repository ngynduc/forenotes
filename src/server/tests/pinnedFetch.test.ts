import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { pinnedFetch } from "../services/pinnedFetch.js";

describe("pinnedFetch", () => {
  let server: http.Server | undefined;
  afterEach(() => new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve())));

  it("refuses to connect when the hostname resolves to a loopback address", async () => {
    let hits = 0;
    server = http.createServer((_req, res) => { hits += 1; res.end("ok"); });
    await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
    const { port } = server.address() as AddressInfo;

    await expect(pinnedFetch(`http://localhost:${port}/`, { method: "POST", headers: {}, body: "{}" })).rejects.toThrow(/local or private/);
    expect(hits).toBe(0);
  });
});
