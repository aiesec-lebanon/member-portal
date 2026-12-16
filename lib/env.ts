import "server-only";
import { z } from "zod";

const schema = z.object({
  GOOGLE_SCRIPT_URL: z.url(),
  DATABASE_URL: z.string().min(1).optional(),
  DATABASE_CA_CERT: z.string().optional(),
  // The end-to-end stack's in-memory Postgres has one session, so it needs one connection.
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(100).optional(),
  GIS_GRAPHQL_URL: z.url().default("https://gis-api.aiesec.org/graphql"),
  GIS_SERVICE_TOKEN: z.string().min(1).optional(),
  AIESEC_AUTH_URL: z.url().default("https://auth.aiesec.org/oauth"),
  AIESEC_CLIENT_ID: z.string().min(1).optional(),
  AIESEC_CLIENT_SECRET: z.string().min(1).optional(),
  AIESEC_REDIRECT_URI: z.url().optional(),
  OAUTH_PKCE: z.enum(["true", "false"]).default("false").transform((v) => v === "true"),
  SESSION_SECRET: z.string().min(32).optional(),
  CRON_SECRET: z.string().min(32).optional(),
  // Signing secret of the AIESEC Forms webhook that delivers applications.
  FORMS_WEBHOOK_SECRET: z.string().min(16).optional(),
  // 32 random bytes, base64. Encrypts the ClickUp tokens admins save.
  SECRETS_KEY: z
    .string()
    .refine((v) => Buffer.from(v, "base64").length === 32, "32 bytes, base64")
    .optional(),
  CLICKUP_API_URL: z.url().default("https://api.clickup.com/api/v2"),
  // "on" turns on View as. Never honoured on Vercel production.
  VIEW_AS: z.enum(["on", "off"]).default("off"),
  VERCEL_ENV: z.string().optional(),
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

export function env(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}

export function parseEnv(source: Record<string, string | undefined>): Env {
  // A blank line in an env file means "not set".
  const set = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ""));
  const result = schema.safeParse(set);
  if (!result.success) {
    const names = result.error.issues.map((issue) => issue.path.join("."));
    throw new Error(`Missing or invalid environment variables: ${names.join(", ")}`);
  }
  return result.data;
}
