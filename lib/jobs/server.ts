import "server-only";

import { db } from "@/lib/db";
import { gis } from "@/lib/gis/client";
import { runNightly } from "@/lib/jobs/nightly";

export function runNightlyNow(requestedById?: number) {
  return runNightly(db(), gis(), new Date(), requestedById);
}
