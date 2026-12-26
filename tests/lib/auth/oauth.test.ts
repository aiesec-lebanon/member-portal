import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import { beginHandshake, checkHandshake, exchangeCode, type OAuthConfig, OAuthError } from "@/lib/auth/oauth";

const config: OAuthConfig = {
  authUrl: "https://auth.test/oauth/",
  clientId: "client",
  clientSecret: "client-secret-value",
  redirectUri: "https://members.test/api/auth/callback",
  pkce: false,
};

describe("handshake", () => {
  it("sends the member to AIESEC with a fresh state and no PKCE by default", () => {
    const { url } = beginHandshake(config, "/app/people");
    const u = new URL(url);
    expect(u.origin + u.pathname).toBe("https://auth.test/oauth/authorize");
    expect(Object.fromEntries(u.searchParams)).toMatchObject({ response_type: "code", client_id: "client", redirect_uri: config.redirectUri });
    expect(u.searchParams.get("state")).toHaveLength(43);
    expect(u.searchParams.has("code_challenge")).toBe(false);
  });

  it("accepts the matching state once and returns the safe return path", () => {
    const { url, cookie } = beginHandshake(config, "/app/people?tab=history");
    const state = new URL(url).searchParams.get("state");
    expect(checkHandshake(cookie, state)).toEqual({ ok: true, returnTo: "/app/people?tab=history", verifier: undefined });
  });

  it("rejects a wrong, missing or tampered state", () => {
    const { cookie } = beginHandshake(config, null);
    expect(checkHandshake(cookie, "wrong")).toEqual({ ok: false });
    expect(checkHandshake(undefined, "x")).toEqual({ ok: false });
    expect(checkHandshake(cookie, null)).toEqual({ ok: false });
    expect(checkHandshake("not-json", "x")).toEqual({ ok: false });
  });

  it("never carries an outside return path", () => {
    const { url, cookie } = beginHandshake(config, "https://evil.example");
    expect(checkHandshake(cookie, new URL(url).searchParams.get("state"))).toMatchObject({ returnTo: "/app" });
  });

  it("adds an S256 challenge when PKCE is on", () => {
    const { url, cookie } = beginHandshake({ ...config, pkce: true }, null);
    const u = new URL(url);
    const result = checkHandshake(cookie, u.searchParams.get("state"));
    if (!result.ok || !result.verifier) throw new Error("expected a verifier");
    expect(u.searchParams.get("code_challenge_method")).toBe("S256");
    expect(u.searchParams.get("code_challenge")).toBe(createHash("sha256").update(result.verifier).digest("base64url"));
  });
});

describe("exchangeCode", () => {
  it("posts the code and returns the access token", async () => {
    let sent: URLSearchParams | undefined;
    const fetch = (async (_url: string, init: RequestInit) => {
      sent = init.body as URLSearchParams;
      return Response.json({ access_token: "user-token" });
    }) as unknown as typeof globalThis.fetch;

    expect(await exchangeCode(config, "the-code", "the-verifier", fetch)).toBe("user-token");
    expect(Object.fromEntries(sent!)).toMatchObject({ grant_type: "authorization_code", code: "the-code", code_verifier: "the-verifier" });
  });

  it("fails cleanly without exposing the client secret", async () => {
    const fetch = (async () => new Response("denied", { status: 401 })) as unknown as typeof globalThis.fetch;
    const error = await exchangeCode(config, "c", undefined, fetch).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(OAuthError);
    expect(String(error)).not.toContain("client-secret-value");
    await expect(exchangeCode(config, "c", undefined, (async () => Response.json({})) as unknown as typeof globalThis.fetch)).rejects.toBeInstanceOf(OAuthError);
  });
});
