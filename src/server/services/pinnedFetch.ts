import { lookup as dnsLookup } from "node:dns";
import http from "node:http";
import https from "node:https";
import { Readable } from "node:stream";
import { isBlockedLlmHost } from "./llmEndpointGuard.js";

/** DNS lookup used by the socket itself, so the address that is checked is the address that is connected to. */
function guardedLookup(hostname: string, options: object, callback: (...args: unknown[]) => void) {
  dnsLookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error);
    const list = addresses as Array<{ address: string; family: number }>;
    if (list.length === 0 || list.some(({ address }) => isBlockedLlmHost(address))) {
      return callback(new Error("LLM API base URL resolves to a local or private address."));
    }
    if ((options as { all?: boolean }).all) return callback(null, list);
    return callback(null, list[0].address, list[0].family);
  });
}

/** Minimal fetch (POST + streaming body, no redirects) whose connections are DNS-pinned and re-validated at connect time. */
export function pinnedFetch(url: string, init: { method: string; headers: Record<string, string>; body: string; signal?: AbortSignal }) {
  const target = new URL(url);
  const transport = target.protocol === "https:" ? https : http;
  return new Promise<Response>((resolve, reject) => {
    const request = transport.request(
      target,
      { method: init.method, headers: { ...init.headers, "Content-Length": Buffer.byteLength(init.body) }, signal: init.signal, lookup: guardedLookup as never },
      (res) => {
        const headers = new Headers();
        for (const [name, value] of Object.entries(res.headers)) {
          if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(", ") : value);
        }
        const status = res.statusCode ?? 502;
        const noBody = [204, 205, 304].includes(status);
        if (noBody) res.resume();
        resolve(new Response(noBody ? null : (Readable.toWeb(res) as ReadableStream), { status, headers }));
      }
    );
    request.on("error", reject);
    request.end(init.body);
  });
}
