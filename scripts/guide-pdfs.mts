// Prints each role guide to public/guides/<role>.pdf from a running copy of the portal.
// Usage: node scripts/guide-pdfs.mts http://localhost:3200
import { chromium } from "@playwright/test";

const base = process.argv[2];
if (!base) throw new Error("Give the address of a running portal, such as http://localhost:3200");

const browser = await chromium.launch();
const page = await browser.newPage({ colorScheme: "light", reducedMotion: "reduce" });
// Screens as JPEG at print size: Chromium keeps a JPEG as it is but stores WebP uncompressed.
await page.route("**/_next/image**", (route) => route.continue({ headers: { ...route.request().headers(), accept: "image/jpeg" } }));
await page.goto(new URL("/how-it-works", base).href);
const slugs = await page.locator("main h3 a").evaluateAll((links) => links.map((a) => a.getAttribute("href")!.split("/").pop()!));
for (const slug of slugs) {
  await page.goto(new URL(`/how-it-works/${slug}`, base).href, { waitUntil: "networkidle" });
  await page.evaluate(async () => {
    for (const img of document.images) {
      img.loading = "eager";
      const original = new URL(img.currentSrc || img.src).searchParams.get("url");
      if (original) {
        img.removeAttribute("srcset");
        img.src = `/_next/image?url=${encodeURIComponent(original)}&w=1200&q=85`;
      }
    }
    await Promise.all([...document.images].map((img) => img.decode().catch(() => undefined)));
    // Links would point at the server the PDF was printed from.
    for (const a of document.querySelectorAll("a")) a.removeAttribute("href");
  });
  await page.pdf({
    path: `public/guides/${slug}.pdf`,
    format: "A4",
    printBackground: true,
    margin: { top: "16mm", bottom: "16mm", left: "14mm", right: "14mm" },
    tagged: true,
    outline: true,
  });
  console.log(`public/guides/${slug}.pdf`);
}
await browser.close();
