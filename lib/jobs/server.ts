import "server-only";

import { db } from "@/lib/db";
import { gis } from "@/lib/gis/client";
import { runNightly } from "@/lib/jobs/nightly";

export function runNightlyNow() {
  return runNightly(db(), gis());
}
