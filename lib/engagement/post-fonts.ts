import "server-only";

import { readFile } from "node:fs/promises";
import { join } from "node:path";

const WEIGHTS = [
  ["Lato-Regular.ttf", 400],
  ["Lato-Bold.ttf", 700],
  ["Lato-Black.ttf", 900],
] as const;

// Lato 1.104 from Google Fonts: next/og can't read the newer Lato 2 tables.
export function postFonts() {
  return Promise.all(
    WEIGHTS.map(async ([file, weight]) => ({ name: "Lato", data: await readFile(join(process.cwd(), "assets/fonts", file)), weight, style: "normal" as const })),
  );
}
