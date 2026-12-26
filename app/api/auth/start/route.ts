import { type NextRequest, NextResponse } from "next/server";

import { beginHandshake, HANDSHAKE_COOKIE, HANDSHAKE_TTL_SECONDS } from "@/lib/auth/oauth";
import { allowSignInAttempt, cookieOptions, oauthConfig } from "@/lib/auth/server";
import { log } from "@/lib/log";
import { clientIp } from "@/lib/security/client-ip";

export async function GET(request: NextRequest) {
  const back = (error: string) => NextResponse.redirect(new URL(`/signin?error=${error}`, request.url), 303);
  try {
    if (!(await allowSignInAttempt(clientIp(request.headers)))) return back("busy");
    const { url, cookie } = beginHandshake(oauthConfig(), request.nextUrl.searchParams.get("returnTo"));
    const response = NextResponse.redirect(url, 303);
    response.cookies.set(HANDSHAKE_COOKIE, cookie, cookieOptions(HANDSHAKE_TTL_SECONDS));
    return response;
  } catch (error) {
    log.error("auth.start_failed", { error });
    return back("unavailable");
  }
}
