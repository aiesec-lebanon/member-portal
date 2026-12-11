import type { Metadata } from "next";
import { Figtree, Unbounded } from "next/font/google";

import "./globals.css";
import CookieConsent from "@/components/CookieConsent";

const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree" });
const unbounded = Unbounded({ subsets: ["latin"], variable: "--font-unbounded" });

// Runs before first paint so the saved or OS theme never flashes the wrong colours.
const themeScript = `try{var t=localStorage.getItem("theme");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){}`;

const description = "Join AIESEC in Lebanon at LAU or AUB and grow as a leader through real responsibility, projects and events.";

export const metadata: Metadata = {
  metadataBase: new URL("https://members.aieseclb.org"),
  title: { default: "AIESEC in Lebanon", template: "%s | AIESEC in Lebanon" },
  description,
  icons: { icon: "/logos/aiesec_man.png", apple: "/logos/aiesec_man.png" },
  openGraph: { siteName: "AIESEC in Lebanon", title: "AIESEC in Lebanon", description, images: ["/images/hero/hero-main.jpg"] },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${figtree.variable} ${unbounded.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        {children}
        <CookieConsent />
      </body>
    </html>
  );
}