import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET as callback } from "@/app/api/auth/callback/route";
import { GET as start } from "@/app/api/auth/start/route";
import { beginHandshake, HANDSHAKE_COOKIE } from "@/lib/auth/oauth";
import * as server from "@/lib/auth/server";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { proxy } from "@/proxy";

const config = { authUrl: "https://auth.test/oauth", clientId: "c", clientSecret: "s", redirectUri: "https://members.test/api/auth/callback", pkce: false };

vi.mock("@/lib/auth/server", async () => {
  const actual = await vi.importActual<typeof server>("@/lib/auth/server");
  return { cookieOptions: actual.cookieOptions, oauthConfig: vi.fn(), allowSignInAttempt: vi.fn(), signInWithCode: vi.fn() };
});

const mocked = vi.mocked(server);

beforeEach(() => {
  vi.resetAllMocks();
  mocked.oauthConfig.mockReturnValue(config);
  mocked.allowSignInAttempt.mockResolvedValue(true);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

const request = (path: string, cookies: Record<string, string> = {}) =>
  new NextRequest(`https://members.test${path}`, {
    headers: { cookie: Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join("; "), "x-real-ip": "203.0.113.9" },
  });

function setCookie(response: Response, name: string): string | undefined {
  return response.headers.getSetCookie().find((c) => c.startsWith(`${name}=`));
}

function handshake(returnTo = "/app/people") {
  const { url, cookie } = beginHandshake(config, returnTo);
  return { state: new URL(url).searchParams.get("state")!, cookie };
}

describe("GET /api/auth/start", () => {
  it("redirects to AIESEC and stores the handshake in a secure cookie", async () => {
    const response = await start(request("/api/auth/start?returnTo=/app/people"));
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toMatch(/^https:\/\/auth\.test\/oauth\/authorize\?/);
    expect(setCookie(response, HANDSHAKE_COOKIE)).toMatch(/HttpOnly/i);
    expect(setCookie(response, HANDSHAKE_COOKIE)).toMatch(/Secure/i);
    expect(mocked.allowSignInAttempt).toHaveBeenCalledWith("203.0.113.9");
  });

  it("slows down repeated attempts", async () => {
    mocked.allowSignInAttempt.mockResolvedValue(false);
    expect((await start(request("/api/auth/start"))).headers.get("location")).toBe("https://members.test/signin?error=busy");
  });

  it("explains instead of crashing when sign-in is not set up", async () => {
    mocked.oauthConfig.mockImplementation(() => {
      throw new Error("AIESEC sign-in is not configured");
    });
    expect((await start(request("/api/auth/start"))).headers.get("location")).toBe("https://members.test/signin?error=unavailable");
  });
});

describe("GET /api/auth/callback", () => {
  it("opens a session and returns to the page the member asked for", async () => {
    const { state, cookie } = handshake();
    mocked.signInWithCode.mockResolvedValue({ ok: true, personId: 42, token: "session-token", expiresAt: new Date(Date.now() + 3_600_000) });

    const response = await callback(request(`/api/auth/callback?code=abc&state=${state}`, { [HANDSHAKE_COOKIE]: cookie }));
    expect(response.headers.get("location")).toBe("https://members.test/app/people");
    expect(setCookie(response, SESSION_COOKIE)).toMatch(/^__Host-session=session-token;.*Path=\/.*Secure/i);
    expect(setCookie(response, HANDSHAKE_COOKIE)).toMatch(/Max-Age=0/i);
    expect(mocked.signInWithCode).toHaveBeenCalledWith("abc", undefined);
  });

  it.each([
    ["a wrong state", (s: string) => `/api/auth/callback?code=abc&state=${s}x`, "expired"],
    ["no code (cancelled at AIESEC)", (s: string) => `/api/auth/callback?error=access_denied&state=${s}`, "cancelled"],
  ])("refuses %s", async (_name, path, error) => {
    const { state, cookie } = handshake();
    const response = await callback(request(path(state), { [HANDSHAKE_COOKIE]: cookie }));
    expect(response.headers.get("location")).toBe(`https://members.test/signin?error=${error}`);
    expect(setCookie(response, SESSION_COOKIE)).toBeUndefined();
    expect(mocked.signInWithCode).not.toHaveBeenCalled();
  });

  it("refuses a callback without the handshake cookie", async () => {
    const { state } = handshake();
    expect((await callback(request(`/api/auth/callback?code=abc&state=${state}`))).headers.get("location")).toBe(
      "https://members.test/signin?error=expired",
    );
  });

  it("tells people outside AIESEC in Lebanon why they can't sign in", async () => {
    const { state, cookie } = handshake();
    mocked.signInWithCode.mockResolvedValue({ ok: false, reason: "not_member" });
    const response = await callback(request(`/api/auth/callback?code=abc&state=${state}`, { [HANDSHAKE_COOKIE]: cookie }));
    expect(response.headers.get("location")).toBe("https://members.test/signin?error=not_member");
  });

  it("reports AIESEC or GIS being down without a session", async () => {
    const { state, cookie } = handshake();
    mocked.signInWithCode.mockRejectedValue(new Error("GIS CurrentPerson failed (502)"));
    const response = await callback(request(`/api/auth/callback?code=abc&state=${state}`, { [HANDSHAKE_COOKIE]: cookie }));
    expect(response.headers.get("location")).toBe("https://members.test/signin?error=unavailable");
    expect(setCookie(response, SESSION_COOKIE)).toBeUndefined();
  });
});

describe("proxy", () => {
  it("sends visitors without a session to sign in, keeping where they were going", () => {
    const response = proxy(request("/app/people/42?tab=history"));
    expect(response.headers.get("location")).toBe("https://members.test/signin?returnTo=%2Fapp%2Fpeople%2F42%3Ftab%3Dhistory");
  });

  it("lets requests with a session cookie through to the page's own check", () => {
    expect(proxy(request("/app", { [SESSION_COOKIE]: "t" })).headers.get("x-middleware-next")).toBe("1");
  });
});
