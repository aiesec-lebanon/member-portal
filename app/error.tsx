"use client";

import { buttonClass } from "@/components/ui/Button";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main id="main" className="wrap" style={{ padding: "96px 0" }}>
      <h1 className="t-title">Something went wrong</h1>
      <p className="t-lead" style={{ marginTop: 12, maxWidth: "48ch" }}>
        This page could not load. Try again in a moment.
      </p>
      <button type="button" className={buttonClass({})} style={{ marginTop: 28 }} onClick={reset}>
        Try again
      </button>
    </main>
  );
}
