import { defineConfig } from "prisma/config";

// The Prisma CLI doesn't read .env.local the way Next.js does.
try {
  process.loadEnvFile(".env.local");
} catch {
  // Not present on Vercel or in CI.
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: process.env.DIRECT_URL || process.env.DATABASE_URL },
});
