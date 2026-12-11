import { SiteHeader } from "@/components/site/SiteHeader";
import { ButtonLink } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <>
      <SiteHeader back />
      <main id="main" className="wrap" style={{ padding: "96px 0" }}>
        <h1 className="t-title">Page not found</h1>
        <p className="t-lead" style={{ marginTop: 12, maxWidth: "48ch" }}>
          The link may be old or mistyped. You can start again from the home page.
        </p>
        <ButtonLink href="/" style={{ marginTop: 28 }}>
          Back to home
        </ButtonLink>
      </main>
    </>
  );
}
