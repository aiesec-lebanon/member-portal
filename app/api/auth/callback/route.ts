import { type NextRequest, NextResponse } from "next/server";

import { checkHandshake, HANDSHAKE_COOKIE } from "@/lib/auth/oauth";
import { cookieOptions, signInWithCode } from "@/lib/auth/server";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { log } from "@/lib/log";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const handshake = checkHandshake(request.cookies.get(HANDSHAKE_COOKIE)?.value, params.get("state"));
  const code = params.get("code");

  const finish = (path: string) => {
    const response = NextResponse.redirect(new URL(path, request.url), 303);
    // A handshake is single use, whatever the outcome.
    response.cookies.set(HANDSHAKE_COOKIE, "", cookieOptions(0));
    return response;
  };

  if (!handshake.ok) return finish("/signin?error=expired");
  if (!code) return finish("/signin?error=cancelled");

  try {
    const result = await signInWithCode(code, handshake.verifier);
    if (!result.ok) return finish("/signin?error=not_member");
    const response = finish(handshake.returnTo);
    const maxAge = Math.floor((result.expiresAt.getTime() - Date.now()) / 1000);
    response.cookies.set(SESSION_COOKIE, result.token, cookieOptions(maxAge));
    return response;
  } catch (error) {
    log.error("auth.callback_failed", { error });
    return finish("/signin?error=unavailable");
  }
}
