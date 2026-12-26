import { createHash, timingSafeEqual } from "node:crypto";

import { z } from "zod";

import { randomToken } from "@/lib/auth/session";
import { safeReturnTo } from "@/lib/security/return-to";

export const HANDSHAKE_COOKIE = "__Host-oauth";
export const HANDSHAKE_TTL_SECONDS = 10 * 60;
const TOKEN_TIMEOUT_MS = 10_000;

export type OAuthConfig = { authUrl: string; clientId: string; clientSecret: string; redirectUri: string; pkce: boolean };

export class OAuthError extends Error {
  constructor(readonly status?: number) {
    super(`AIESEC token exchange failed${status ? ` (${status})` : ""}`);
    this.name = "OAuthError";
  }
}

const handshake = z.object({ s: z.string().min(1), v: z.string().optional(), r: z.string() });

const base = (config: OAuthConfig) => config.authUrl.replace(/\/$/, "");

export function beginHandshake(config: OAuthConfig, returnTo: string | null): { url: string; cookie: string } {
  const state = randomToken();
  const verifier = config.pkce ? randomToken(48) : undefined;
  const params = new URLSearchParams({ response_type: "code", client_id: config.clientId, redirect_uri: config.redirectUri, state });
  if (verifier) {
    params.set("code_challenge", createHash("sha256").update(verifier).digest("base64url"));
    params.set("code_challenge_method", "S256");
  }
  const cookie = Buffer.from(JSON.stringify({ s: state, v: verifier, r: safeReturnTo(returnTo) })).toString("base64url");
  return { url: `${base(config)}/authorize?${params}`, cookie };
}

export type HandshakeResult = { ok: true; returnTo: string; verifier?: string } | { ok: false };

export function checkHandshake(cookie: string | undefined, returnedState: string | null): HandshakeResult {
  if (!cookie || !returnedState) return { ok: false };
  let parsed: z.infer<typeof handshake>;
  try {
    parsed = handshake.parse(JSON.parse(Buffer.from(cookie, "base64url").toString("utf8")));
  } catch {
    return { ok: false };
  }
  const expected = Buffer.from(parsed.s);
  const actual = Buffer.from(returnedState);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return { ok: false };
  return { ok: true, returnTo: safeReturnTo(parsed.r), verifier: parsed.v };
}

// The token is returned for one GIS call at sign-in and never stored.
export async function exchangeCode(config: OAuthConfig, code: string, verifier?: string, fetchFn: typeof fetch = fetch): Promise<string> {
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    client_id: config.clientId,
    client_secret: config.clientSecret,
    redirect_uri: config.redirectUri,
  });
  if (verifier) body.set("code_verifier", verifier);

  let response: Response;
  try {
    response = await fetchFn(`${base(config)}/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(TOKEN_TIMEOUT_MS),
    });
  } catch {
    throw new OAuthError();
  }
  if (!response.ok) throw new OAuthError(response.status);
  const token = ((await response.json().catch(() => null)) as { access_token?: unknown } | null)?.access_token;
  if (typeof token !== "string" || !token) throw new OAuthError(response.status);
  return token;
}
