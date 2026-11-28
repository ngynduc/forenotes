import { AppError } from "../errors.js";

const SIGNATURES: Record<string, (data: Buffer) => boolean> = {
  "image/png": (data) => data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  "image/jpeg": (data) => data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff,
  "image/gif": (data) => ["GIF87a", "GIF89a"].includes(data.subarray(0, 6).toString("latin1")),
  "image/webp": (data) => data.subarray(0, 4).toString("latin1") === "RIFF" && data.subarray(8, 12).toString("latin1") === "WEBP"
};

/** The declared Content-Type is client-controlled; require the bytes to actually look like that image format. */
export function assertImageMatchesContentType(data: Buffer, contentType: string) {
  if (!SIGNATURES[contentType]?.(data)) {
    throw new AppError(400, "The file content does not match its image type.");
  }
}
