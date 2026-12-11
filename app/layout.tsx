import { Figtree, Unbounded } from "next/font/google";

import "./globals.css";
import ScrollProgress from "@/components/ScrollProgress";
import CookieConsent from "@/components/CookieConsent";

const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree" });
const unbounded = Unbounded({ subsets: ["latin"], variable: "--font-unbounded" });

// Runs before first paint so the saved or OS theme never flashes the wrong colours.
const themeScript = `try{var t=localStorage.getItem("theme");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){}`;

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
    <html lang="en" className={`${figtree.variable} ${unbounded.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <ScrollProgress />
        {children}
        <CookieConsent />
      </body>
    </html>
  );
}