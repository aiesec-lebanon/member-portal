import type { Metadata } from "next";
import { Inter } from "next/font/google";

import "./globals.css";
import ScrollProgress from "@/components/ScrollProgress";
import CookieConsent from "@/components/CookieConsent";

const inter = Inter({
  subsets: ["latin"],
});

export const metadata = {
  title: "AIESEC Lebanon Experience",
  description: "Develop leadership through practical experiences and global opportunities.",
  icons: {
    icon: "/logos/aiesec_man.png",
    shortcut: "/logos/aiesec_man.png",
    apple: "/logos/aiesec_man.png",
  },

  openGraph: {
    title: "AIESEC Lebanon",

    description: "Develop leadership through practical experiences.",

    images: [
      "/images/hero/hero-main.jpg",
    ],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body
        className={inter.className}
      >
        <ScrollProgress />
        {children}
        <CookieConsent />
      </body>
    </html>
  );
}