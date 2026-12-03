import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { AppError } from "../errors.js";

export function allowUnsafeLlmEndpoints() {
  return process.env.FORENOTES_ALLOW_UNSAFE_LLM_ENDPOINTS === "true";
}

export function isBlockedLlmHost(hostname: string) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (isLoopbackHost(host) || host === "metadata.google.internal" || host.endsWith(".internal") || host.endsWith(".local")) {
    return true;
  }
  if (process.env.NODE_ENV === "production" && !host.includes(".")) {
    return true;
  }
  if (isIP(host) === 4) {
    return isBlockedIpv4(host);
  }
  if (isIP(host) === 6) {
    return isBlockedIpv6(host);
  }
  return false;
}

export function isLoopbackHost(host: string) {
  return host === "localhost" || host === "::1" || host === "127.0.0.1" || host.startsWith("127.");
}

function isBlockedIpv4(host: string) {
  const octets = host.split(".").map((part) => Number(part));
  if (octets.length !== 4 || octets.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return true;
  }
  const [first, second] = octets;
  return (
    first === 0 ||
    first === 10 ||
    first === 127 ||
    first === 169 && second === 254 ||
    first === 172 && second >= 16 && second <= 31 ||
    first === 192 && second === 168 ||
    first === 100 && second >= 64 && second <= 127 ||
    first === 198 && (second === 18 || second === 19) ||
    first >= 224
  );
}

export function isBlockedIpv6(host: string) {
  const groups = parseIpv6(host.toLowerCase().replace(/^\[|\]$/g, "").split("%")[0]);
  if (!groups) {
    return true;
  }
  const embeddedV4 = `${groups[6] >> 8}.${groups[6] & 255}.${groups[7] >> 8}.${groups[7] & 255}`;
  const leadingZero = groups.slice(0, 5).every((group) => group === 0);
  // :: and ::1, IPv4-mapped (::ffff:a.b.c.d, also in hex form), IPv4-compatible and NAT64 (64:ff9b::/96) carry an IPv4 address.
  if (leadingZero && groups[5] === 0 && groups[6] === 0 && groups[7] <= 1) {
    return true;
  }
  if ((leadingZero && (groups[5] === 0xffff || groups[5] === 0)) || (groups[0] === 0x64 && groups[1] === 0xff9b && groups.slice(2, 6).every((group) => group === 0))) {
    return isBlockedIpv4(embeddedV4);
  }
  return (groups[0] & 0xfe00) === 0xfc00 || (groups[0] & 0xffc0) === 0xfe80 || (groups[0] & 0xff00) === 0xff00;
}

function parseIpv6(host: string) {
  if (isIP(host) !== 6) {
    return null;
  }
  let text = host;
  const dotted = /(\d+\.\d+\.\d+\.\d+)$/.exec(text);
  if (dotted) {
    const octets = dotted[1].split(".").map(Number);
    text = text.slice(0, -dotted[1].length) + `${((octets[0] << 8) | octets[1]).toString(16)}:${((octets[2] << 8) | octets[3]).toString(16)}`;
  }
  const [head, tail] = text.split("::");
  const headGroups = head ? head.split(":") : [];
  const tailGroups = tail === undefined ? [] : tail ? tail.split(":") : [];
  const missing = 8 - headGroups.length - tailGroups.length;
  const all = tail === undefined ? headGroups : [...headGroups, ...Array<string>(Math.max(missing, 0)).fill("0"), ...tailGroups];
  const groups = all.map((group) => parseInt(group, 16));
  return groups.length === 8 && groups.every((group) => Number.isInteger(group)) ? groups : null;
}

export async function assertLlmDestinationResolvesPublicly(baseUrl: string | null) {
  if (!baseUrl) {
    return;
  }
  if (allowUnsafeLlmEndpoints()) {
    return;
  }
  const hostname = new URL(baseUrl).hostname.replace(/^\[|\]$/g, "");
  if (process.env.NODE_ENV === "production") {
    const allowedHosts = (process.env.FORENOTES_LLM_ALLOWED_HOSTS ?? "")
      .split(",")
      .map((host) => host.trim().toLowerCase())
      .filter(Boolean);
    if (allowedHosts.length === 0 || !allowedHosts.includes(hostname.toLowerCase())) {
      throw new AppError(400, "Custom LLM endpoints must be listed in FORENOTES_LLM_ALLOWED_HOSTS in production.");
    }
  }
  if (isIP(hostname)) {
    return;
  }
  try {
    const addresses = await lookup(hostname, { all: true, verbatim: true });
    if (addresses.some(({ address }) => isBlockedLlmHost(address))) {
      throw new AppError(400, "LLM API base URL resolves to a local or private address.");
    }
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(400, "LLM API base URL could not be resolved.");
  }
}
