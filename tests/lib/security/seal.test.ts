import { randomBytes } from "node:crypto";

import { describe, expect, it } from "vitest";

import { canSeal, SealError, seal, unseal } from "@/lib/security/seal";

const key = randomBytes(32).toString("base64");

describe("seal", () => {
  it("opens only with the same key and context", () => {
    const sealed = seal("pk_secret_token", "clickup-account:7", key);
    expect(Buffer.from(sealed).toString("utf8")).not.toContain("pk_secret_token");
    expect(unseal(sealed, "clickup-account:7", key)).toBe("pk_secret_token");
    expect(() => unseal(sealed, "clickup-account:8", key)).toThrow(SealError);
    expect(() => unseal(sealed, "clickup-account:7", randomBytes(32).toString("base64"))).toThrow(SealError);
  });

  it("never seals the same way twice and notices tampering", () => {
    const a = seal("same", "c", key);
    const b = seal("same", "c", key);
    expect(Buffer.from(a).equals(Buffer.from(b))).toBe(false);
    const broken = Buffer.from(a);
    broken[broken.length - 1] ^= 1;
    expect(() => unseal(broken, "c", key)).toThrow(SealError);
    expect(() => unseal(new Uint8Array(5), "c", key)).toThrow(SealError);
  });

  it("needs a key", () => {
    expect(canSeal("")).toBe(false);
    expect(() => seal("x", "c", "")).toThrow(new SealError("no_key"));
  });
});
