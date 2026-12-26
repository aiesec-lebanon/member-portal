import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// A calendar link is a random key and its signature, so a copy of the database alone can't make one that works.
export const newFeedKey = () => randomBytes(16).toString("base64url");

const sign = (key: string, secret: string) => createHmac("sha256", secret).update(`calendar:${key}`).digest("base64url");

export const feedToken = (key: string, secret: string) => `${key}.${sign(key, secret)}`;

// The key, when the token is one this server signed.
export function feedKey(token: string, secret: string): string | null {
  const match = /^([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{43})(?:\.ics)?$/.exec(token);
  if (!match) return null;
  const [expected, given] = [Buffer.from(sign(match[1], secret)), Buffer.from(match[2])];
  return expected.length === given.length && timingSafeEqual(expected, given) ? match[1] : null;
}
