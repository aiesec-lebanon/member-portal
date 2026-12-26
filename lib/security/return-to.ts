const BASE = "https://portal.invalid";

// Only paths inside the HR tool, so a crafted link can't send someone elsewhere after sign-in.
export function safeReturnTo(value: string | null | undefined, fallback = "/app"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u001f]/.test(value)) return fallback;
  try {
    const url = new URL(value, BASE);
    if (url.origin !== BASE) return fallback;
    if (url.pathname !== "/app" && !url.pathname.startsWith("/app/")) return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}
