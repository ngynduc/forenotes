import { describe, expect, it } from "vitest";
import { isBlockedIpv6 } from "../services/llmEndpointGuard.js";

describe("isBlockedIpv6", () => {
  it.each(["::", "::1", "::ffff:7f00:1", "::ffff:a00:1", "::ffff:10.0.0.1", "fd00::1", "fe80::1", "::ffff:c0a8:1", "64:ff9b::a00:1"])(
    "blocks %s",
    (host) => expect(isBlockedIpv6(host)).toBe(true)
  );
  it.each(["2606:4700:4700::1111", "::ffff:808:808"])("allows %s", (host) => expect(isBlockedIpv6(host)).toBe(false));
});
