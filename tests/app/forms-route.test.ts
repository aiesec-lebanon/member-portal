import { createHmac } from "node:crypto";

import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/forms/applications/route";
import { receiveApplication, recordFormsTest } from "@/lib/data/recruitment/intake";

const SECRET = "whsec_route_test_secret";

vi.mock("@/lib/env", () => ({ env: () => ({ FORMS_WEBHOOK_SECRET: SECRET }) }));
vi.mock("@/lib/data/recruitment/intake", () => ({ receiveApplication: vi.fn(), recordFormsTest: vi.fn() }));

const receive = vi.mocked(receiveApplication);
const test = vi.mocked(recordFormsTest);

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

function post(body: string, { secret = SECRET, at = Math.floor(Date.now() / 1000) } = {}) {
  const signature = `v1=${createHmac("sha256", secret).update(`${at}.${body}`).digest("hex")}`;
  return POST(
    new NextRequest("https://members.test/api/forms/applications", {
      method: "POST",
      body,
      headers: { "content-type": "application/json", "x-aiesec-forms-timestamp": String(at), "x-aiesec-forms-signature": signature },
    }),
  );
}

const response = JSON.stringify({
  event: "response.created",
  responseId: "resp_9",
  submittedAt: "2026-11-19T20:14:00.000Z",
  form: { id: "f", title: "Apply", slug: "apply" },
  respondent: null,
  answers: [{ fieldId: "f_1", label: "Full name", type: "short_text", value: "Lea Haddad" }],
});

describe("POST /api/forms/applications", () => {
  it("stores a signed application", async () => {
    receive.mockResolvedValueOnce("created");
    const res = await post(response);
    expect(res.status).toBe(200);
    expect(receive).toHaveBeenCalledWith(expect.objectContaining({ responseId: "resp_9", fullName: "Lea Haddad" }));
  });

  it("records a test delivery", async () => {
    const res = await post(JSON.stringify({ event: "test", testId: "t", formId: "f", sentAt: "2026-12-12T10:00:00Z" }));
    expect(res.status).toBe(200);
    expect(test).toHaveBeenCalledOnce();
  });

  it("refuses unsigned, wrongly signed and stale deliveries without storing them", async () => {
    expect((await post(response, { secret: "someone_else_secret" })).status).toBe(401);
    expect((await post(response, { at: Math.floor(Date.now() / 1000) - 600 })).status).toBe(401);
    const unsigned = await POST(new NextRequest("https://members.test/api/forms/applications", { method: "POST", body: response }));
    expect(unsigned.status).toBe(401);
    expect(receive).not.toHaveBeenCalled();
  });

  it("refuses a signed body it can't read, and one too large", async () => {
    expect((await post("not json")).status).toBe(400);
    expect((await post(JSON.stringify({ event: "response.deleted" }))).status).toBe(400);
    expect((await post(JSON.stringify({ event: "test", pad: "x".repeat(300 * 1024) }))).status).toBe(413);
  });

  it("asks AIESEC Forms to try again when the database is down", async () => {
    receive.mockRejectedValueOnce(new Error("connection refused"));
    expect((await post(response)).status).toBe(503);
  });
});
