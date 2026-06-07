import { NextResponse } from "next/server";

import { applicationSchema }
from "@/lib/validations";

export async function POST(
  request: Request
) {
  try {
    const body =
      await request.json();

    const validated =
      applicationSchema.parse(body);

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

        body: JSON.stringify(
          validated
        ),
      });

    if (!response.ok) {
      throw new Error(
        "Google Sheets request failed"
      );
    }

    return NextResponse.json({
      success: true,
    });
  } catch (error) {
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