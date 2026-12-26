import { afterEach, describe, expect, it, vi } from "vitest";

import { log, redact } from "@/lib/log";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("redact", () => {
  it("hides values under sensitive keys at any depth", () => {
    expect(
      redact({ accessToken: "x", user: { email: "a@b.co", fullName: "Rana", personId: 12 }, code: "abc", errorCode: "P2002" }),
    ).toEqual({ accessToken: "[redacted]", user: { email: "[redacted]", fullName: "[redacted]", personId: 12 }, code: "[redacted]", errorCode: "P2002" });
  });

  it("scrubs emails, bearer tokens and long secrets from free text", () => {
    const text = redact("sent to rana@example.org with Bearer abc.def and key 3f9a8c7b6d5e4f3a2b1c0d9e8f7a6b5c4d3e");
    expect(text).toBe("sent to [email] with [redacted] and key [redacted]");
  });

  it("keeps ids and paths readable", () => {
    expect(redact("record 5b3e7f0a-1c2d-4e5f-8a9b-0c1d2e3f4a5b at /app/people/4410286?tab=history")).toBe(
      "record 5b3e7f0a-1c2d-4e5f-8a9b-0c1d2e3f4a5b at /app/people/4410286?tab=history",
    );
  });

  it("reduces errors to type and scrubbed message", () => {
    expect(redact(new TypeError("bad input from rana@example.org"))).toEqual({ type: "TypeError", message: "bad input from [email]" });
  });
});

describe("log", () => {
  it("writes one JSON line that fields cannot overwrite", () => {
    const out = vi.spyOn(console, "log").mockImplementation(() => {});
    log.info("sync.done", { level: "fake", count: 3, refreshToken: "r" });
    const line = JSON.parse(out.mock.calls[0][0] as string);
    expect(line).toMatchObject({ level: "info", event: "sync.done", count: 3, refreshToken: "[redacted]" });
  });
});
