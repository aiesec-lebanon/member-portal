import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, sep } from "node:path";

import { describe, expect, it } from "vitest";

const root = process.cwd();
const IMPORT = /(?:from|import)\s*\(?\s*["']([^"']+)["']/g;

function sourceFiles(dir: string): string[] {
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "generated" ? [] : sourceFiles(path);
    return /\.(ts|tsx|mts)$/.test(entry.name) ? [path.split(sep).join("/")] : [];
  });
}

function importsOf(file: string): string[] {
  return [...readFileSync(join(root, file), "utf8").matchAll(IMPORT)].map((m) => m[1]);
}

const files = ["app", "components", "lib"].flatMap(sourceFiles).concat(existsSync(join(root, "proxy.ts")) ? ["proxy.ts"] : []);

// Reads every source file, which is slow while the other test files run.
describe("architecture", { timeout: 30_000 }, () => {
  it("finds the source files and their imports", () => {
    expect(files).toContain("app/page.tsx");
    expect(importsOf("lib/db.ts")).toContain("@/lib/generated/prisma/client");
  });

  it("keeps the database and GIS out of pages and components", () => {
    const offenders = files
      .filter((f) => f.startsWith("app/") || f.startsWith("components/"))
      .filter((f) => importsOf(f).some((i) => /^@\/lib\/(db|gis|generated)|^@prisma\//.test(i)));
    expect(offenders).toEqual([]);
  });

  it("opens the database only from data, jobs and auth modules", () => {
    const offenders = files
      .filter((f) => importsOf(f).includes("@/lib/db"))
      .filter((f) => !/^lib\/(data|jobs|auth)\//.test(f));
    expect(offenders).toEqual([]);
  });
});
