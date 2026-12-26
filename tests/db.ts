import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

import { createClient } from "@/lib/db";
import type { PrismaClient } from "@/lib/generated/prisma/client";

const MIGRATIONS = join(process.cwd(), "prisma", "migrations");

// A fresh in-memory Postgres with every migration applied, served over a local socket.
export async function testDatabase(): Promise<{ prisma: PrismaClient; pg: PGlite; stop: () => Promise<void> }> {
  const pg = await PGlite.create();
  for (const dir of readdirSync(MIGRATIONS, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort()) {
    await pg.exec(readFileSync(join(MIGRATIONS, dir, "migration.sql"), "utf8"));
  }
  const server = new PGLiteSocketServer({ db: pg, port: 0, maxConnections: 10 });
  await server.start();
  const prisma = createClient(`postgresql://postgres@${server.getServerConn()}/postgres`);
  return {
    prisma,
    pg,
    stop: async () => {
      await prisma.$disconnect();
      await server.stop();
      await pg.close();
    },
  };
}
