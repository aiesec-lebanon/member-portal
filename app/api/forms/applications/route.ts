import { type NextRequest, NextResponse } from "next/server";

import { receiveApplication, recordFormsTest } from "@/lib/data/recruitment/intake";
import { env } from "@/lib/env";
import { log } from "@/lib/log";
import { formsEvent, readApplication } from "@/lib/recruitment/form";
import { verifySignature } from "@/lib/recruitment/signature";

const MAX_BODY = 256 * 1024;

const reply = (status: number, body: Record<string, unknown> = {}) => NextResponse.json(body, { status });

// AIESEC Forms posts each application here, signed with FORMS_WEBHOOK_SECRET.
export async function POST(request: NextRequest) {
  const secret = env().FORMS_WEBHOOK_SECRET;
  if (!secret) return reply(503, { error: "not_configured" });
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY) return reply(413, { error: "too_large" });

  const body = await request.text();
  if (body.length > MAX_BODY) return reply(413, { error: "too_large" });
  const signed = verifySignature(secret, request.headers.get("x-aiesec-forms-timestamp"), request.headers.get("x-aiesec-forms-signature"), body);
  if (!signed) {
    log.warn("forms.unsigned");
    return reply(401, { error: "bad_signature" });
  }

  let event;
  try {
    event = formsEvent.parse(JSON.parse(body));
  } catch {
    log.warn("forms.bad_payload");
    return reply(400, { error: "bad_payload" });
  }

  try {
    if (event.event === "test") {
      await recordFormsTest();
      return reply(200, { ok: true });
    }
    return reply(200, { ok: true, result: await receiveApplication(readApplication(event)) });
  } catch (error) {
    // AIESEC Forms tries again later.
    log.error("forms.store_failed", { error });
    return reply(503, { error: "unavailable" });
  }
}
