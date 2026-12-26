import { z } from "zod";

import { optional, requiredText, tooLong } from "@/lib/forms";

export const BUGS_PER_DAY = 5;
export const IMAGE_MAX_BYTES = 2 * 1024 * 1024;
export const IMAGE_MAX_SIDE = 2000;

export const BUG_STATUS = { NEW: "New", LOOKING: "Looking into it", FIXED: "Fixed", WONT_FIX: "Won't fix" } as const;
export type BugStatus = keyof typeof BUG_STATUS;
export const BUG_TAG = { NEW: "tag-blue", LOOKING: "tag-warning", FIXED: "tag-success", WONT_FIX: "tag-neutral" } as const;
export const OPEN_BUGS: BugStatus[] = ["NEW", "LOOKING"];

export const bugSchema = z.object({
  what: requiredText(3000),
  page: optional(z.string().trim().max(300, tooLong(300))),
});
export type BugInput = z.infer<typeof bugSchema>;

// The portal page someone came from, so they don't have to say where it happened.
export function pageFrom(referer: string | null, host: string | null): string | null {
  try {
    const url = new URL(referer ?? "");
    const inPortal = url.pathname === "/app" || url.pathname.startsWith("/app/");
    if (url.host !== host || !inPortal || url.pathname.startsWith("/app/bugs")) return null;
    return url.pathname;
  } catch {
    return null;
  }
}

export const browserFrom = (userAgent: string | null) => userAgent?.trim().slice(0, 300) || null;
