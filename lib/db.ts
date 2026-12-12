import "server-only";

import { PrismaPg } from "@prisma/adapter-pg";
import type { PoolConfig } from "pg";

import { env } from "@/lib/env";
import { PrismaClient } from "@/lib/generated/prisma/client";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

function isLocal(connectionString: string): boolean {
  try {
    return LOCAL_HOSTS.has(new URL(connectionString).hostname);
  } catch {
    return false;
  }
}

const PEM = /-----BEGIN CERTIFICATE-----([\s\S]*?)-----END CERTIFICATE-----/g;

// Env values often lose a certificate's line breaks (pasted on one line, or written as \n), and
// unreadable PEM is silently ignored, so rebuild each certificate in the bundle line by line.
export function pemCertificates(value: string): string {
  const certs = [...value.replace(/\\n/g, "\n").matchAll(PEM)]
    .map((m) => m[1].replace(/\s+/g, ""))
    .filter(Boolean)
    .map((body) => `-----BEGIN CERTIFICATE-----\n${body.match(/.{1,64}/g)!.join("\n")}\n-----END CERTIFICATE-----`);
  if (certs.length === 0) throw new Error("DATABASE_CA_CERT holds no certificate: paste the whole file, BEGIN and END lines included");
  return certs.join("\n");
}

// Remote connections always use TLS; the certificate is verified once DATABASE_CA_CERT is set.
export function sslOption(connectionString: string, caCert?: string): PoolConfig["ssl"] {
  if (/[?&]sslmode=/i.test(connectionString) || isLocal(connectionString)) return undefined;
  const ca = caCert?.trim();
  if (ca) return { ca: pemCertificates(ca), rejectUnauthorized: true };
  return { rejectUnauthorized: false };
}

export function createClient(connectionString: string, caCert?: string, max?: number): PrismaClient {
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString, ssl: sslOption(connectionString, caCert), max }),
  });
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export function db(): PrismaClient {
  if (!globalForPrisma.prisma) {
    const { DATABASE_URL, DATABASE_CA_CERT, DATABASE_POOL_MAX } = env();
    if (!DATABASE_URL) throw new Error("DATABASE_URL is not set");
    globalForPrisma.prisma = createClient(DATABASE_URL, DATABASE_CA_CERT, DATABASE_POOL_MAX);
  }
  return globalForPrisma.prisma;
}
