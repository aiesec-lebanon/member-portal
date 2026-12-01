import Link from "next/link";

import { CookieSettingsButton } from "@/components/CookieConsent";

export default function Footer() {
  return (
    <footer
      className="
      border-t
      border-slate-200
      py-12
      "
    >
      <div
        className="
        max-w-7xl
        mx-auto
        px-6
        flex
        flex-wrap
        justify-center
        gap-x-6
        gap-y-2
        text-muted
        "
      >
        <p>
          © {new Date().getFullYear()}
          {" "}
          AIESEC Lebanon.
          All Rights Reserved.
        </p>
        <Link href="/privacy" className="underline hover:text-text">
          Privacy Notice
        </Link>
        <CookieSettingsButton className="underline hover:text-text cursor-pointer" />
      </div>
    </footer>
  );
}
