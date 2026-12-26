import { defineConfig } from "prisma/config";

// The Prisma CLI doesn't read env files the way Next.js does. Values already set win, so .env.local overrides .env.
for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(file);
  } catch {
    // Not present on Vercel or in CI.
  }
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: process.env.DIRECT_URL || process.env.DATABASE_URL },
});
