import { NextResponse } from "next/server";

import { applicationSchema }
from "@/lib/validations";

// At most 20 applications per IP address per 10 minutes (enough for a shared campus network).
// Kept in server memory only, so it applies per server instance and is forgotten after 10 minutes.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 20;
const recent = new Map<string, number[]>();

function withinLimit(ip: string) {
  const now = Date.now();
  const times = (recent.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (times.length >= MAX_PER_WINDOW) return false;
  times.push(now);
  if (recent.size > 5000) recent.clear();
  recent.set(ip, times);
  return true;
}

export async function POST(
  request: Request
) {
  // Browsers mark requests sent from other sites
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") {
    return NextResponse.json({ success: false }, { status: 403 });
  }

  const ip =
    request.headers.get("x-real-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown";

  try {
    const body =
      await request.json();

    // The hidden "website" field is checked here and never sent on
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { website, ...application } =
      applicationSchema.parse(body);

    if (!withinLimit(ip)) {
      return NextResponse.json(
        { success: false },
        { status: 429, headers: { "Retry-After": "600" } }
      );
    }

    const scriptUrl =
      process.env.GOOGLE_SCRIPT_URL;

    if (!scriptUrl) {
      throw new Error(
        "Missing GOOGLE_SCRIPT_URL"
      );
    }

    const response =
      await fetch(scriptUrl, {
        method: "POST",

        headers: {
          "Content-Type":
            "application/json",
        },

        body: JSON.stringify({
          ...application,
          keepForNextRound: application.keepForNextRound === true,
        }),
      });

    if (!response.ok) {
      throw new Error(
        "Google Sheets request failed"
      );
    }

    return NextResponse.json({
      success: true,
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
      },
      {
        status: 400,
      }
    );
  }
}
