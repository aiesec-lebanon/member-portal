import "server-only";
import { z } from "zod";

const schema = z.object({
  GOOGLE_SCRIPT_URL: z.url(),
  DATABASE_URL: z.string().min(1).optional(),
  DATABASE_CA_CERT: z.string().optional(),
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

export function env(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}

export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = schema.safeParse(source);
  if (!result.success) {
    const names = result.error.issues.map((issue) => issue.path.join("."));
    throw new Error(`Missing or invalid environment variables: ${names.join(", ")}`);
  }
  return result.data;
}
