import { describe, expect, it } from "vitest";
import { assertImageMatchesContentType } from "../services/imageSignature.js";

describe("assertImageMatchesContentType", () => {
  it("accepts matching signatures", () => {
    expect(() => assertImageMatchesContentType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), "image/png")).not.toThrow();
    expect(() => assertImageMatchesContentType(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), "image/jpeg")).not.toThrow();
    expect(() => assertImageMatchesContentType(Buffer.from("GIF89a...."), "image/gif")).not.toThrow();
    expect(() => assertImageMatchesContentType(Buffer.from("RIFF\0\0\0\0WEBPVP8 "), "image/webp")).not.toThrow();
  });
  it("rejects content that does not match the declared type", () => {
    expect(() => assertImageMatchesContentType(Buffer.from("<script>alert(1)</script>"), "image/png")).toThrow(/does not match/);
    expect(() => assertImageMatchesContentType(Buffer.from("GIF89a"), "image/png")).toThrow(/does not match/);
  });
});
