"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

// Tells the portal which part was opened, for the admins' usage counts.
export function UsageBeacon() {
  const pathname = usePathname();
  useEffect(() => {
    navigator.sendBeacon?.("/api/usage", pathname);
  }, [pathname]);
  return null;
}
