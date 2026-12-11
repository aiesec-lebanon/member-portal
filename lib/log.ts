import "server-only";

type Fields = Record<string, unknown>;

// Redaction happens here, so a careless log call can't leak secrets or personal data.
const HIDDEN_KEY = /^(code|state|name)$|token|secret|password|authorization|cookie|verifier|email|phone|fullname|birth|address/i;
const EMAIL = /[^\s@"']+@[^\s@"']+\.[^\s@"']+/g;
const BEARER = /bearer\s+\S+/gi;
const LONG_TOKEN = /[A-Za-z0-9_+=-]{32,}/g;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_DEPTH = 5;

function scrub(text: string): string {
  return text.replace(BEARER, "[redacted]").replace(EMAIL, "[email]").replace(LONG_TOKEN, (m) => (UUID.test(m) ? m : "[redacted]"));
}

export function redact(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) return "[truncated]";
  if (typeof value === "string") return scrub(value);
  if (value instanceof Error) return { type: value.name, message: scrub(value.message) };
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1));
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, HIDDEN_KEY.test(k) ? "[redacted]" : redact(v, depth + 1)]),
    );
  }
  return value;
}

function write(level: "info" | "warn" | "error", event: string, fields?: Fields) {
  const line = JSON.stringify({ ...(redact(fields ?? {}) as Fields), level, time: new Date().toISOString(), event });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export const log = {
  info: (event: string, fields?: Fields) => write("info", event, fields),
  warn: (event: string, fields?: Fields) => write("warn", event, fields),
  error: (event: string, fields?: Fields) => write("error", event, fields),
};
