import { createHmac, timingSafeEqual } from "node:crypto";

// AIESEC Forms signs "<timestamp>.<raw body>" and the signature holds for five minutes.
export const SIGNATURE_WINDOW_S = 300;

export function verifySignature(secret: string, timestamp: string | null, signature: string | null, body: string, nowMs = Date.now()): boolean {
  if (!timestamp || !signature || !/^\d{1,12}$/.test(timestamp)) return false;
  if (Math.abs(nowMs / 1000 - Number(timestamp)) > SIGNATURE_WINDOW_S) return false;
  const expected = Buffer.from(`v1=${createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex")}`);
  const actual = Buffer.from(signature);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
