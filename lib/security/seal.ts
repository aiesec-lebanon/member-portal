import "server-only";

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

import { env } from "@/lib/env";

// AES-256-GCM. Layout: version (1) | iv (12) | tag (16) | ciphertext. The context binds a sealed value to its row.
const VERSION = 1;
const IV = 12;
const TAG = 16;

export class SealError extends Error {
  constructor(readonly code: "no_key" | "broken") {
    super(`Seal ${code}`);
    this.name = "SealError";
  }
}

function keyFrom(raw: string | undefined) {
  if (!raw) throw new SealError("no_key");
  return Buffer.from(raw, "base64");
}

export const canSeal = (raw = env().SECRETS_KEY) => Boolean(raw);

export function seal(plain: string, context: string, raw = env().SECRETS_KEY): Uint8Array<ArrayBuffer> {
  const iv = randomBytes(IV);
  const cipher = createCipheriv("aes-256-gcm", keyFrom(raw), iv);
  cipher.setAAD(Buffer.from(context));
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return new Uint8Array(Buffer.concat([Buffer.from([VERSION]), iv, cipher.getAuthTag(), body]));
}

export function unseal(sealed: Uint8Array, context: string, raw = env().SECRETS_KEY): string {
  const key = keyFrom(raw);
  const box = Buffer.from(sealed);
  if (box.length <= 1 + IV + TAG || box[0] !== VERSION) throw new SealError("broken");
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, box.subarray(1, 1 + IV));
    decipher.setAAD(Buffer.from(context));
    decipher.setAuthTag(box.subarray(1 + IV, 1 + IV + TAG));
    return Buffer.concat([decipher.update(box.subarray(1 + IV + TAG)), decipher.final()]).toString("utf8");
  } catch {
    throw new SealError("broken");
  }
}
