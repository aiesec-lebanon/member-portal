import Image from "next/image";
import Link from "next/link";

import { cn } from "@/lib/utils";

// Brand rule: the logo stands alone. Write "AIESEC in Lebanon" in page text, never beside it.
export function Brand({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("brand", className)} aria-label="AIESEC in Lebanon, home">
      <Image src="/brand/aiesec-logo-blue.svg" alt="" width={1189} height={169} unoptimized priority />
    </Link>
  );
}
