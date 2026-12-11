import { ArrowRight, CircleAlert, Info, Lock } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";

import { Brand } from "@/components/ui/Brand";
import { buttonClass } from "@/components/ui/Button";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { getActor } from "@/lib/auth/server";
import { getPublicContent } from "@/lib/data/content";
import { safeReturnTo } from "@/lib/security/return-to";

import styles from "./signin.module.css";

export const metadata: Metadata = { title: "Sign in to the member portal" };

const ERRORS: Record<string, string> = {
  not_member:
    "This AIESEC account has no position in AIESEC in Lebanon. If you joined recently, ask your LCVP Talent Management to check your position in EXPA.",
  cancelled: "Sign-in was cancelled. Sign in again when you're ready.",
  expired: "Sign-in took too long or started in another browser. Please try again.",
  busy: "Too many sign-in attempts from your network. Wait ten minutes and try again.",
  unavailable: "AIESEC's sign-in can't be reached just now. Try again in a few minutes.",
};

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function SignInPage(props: PageProps<"/signin">) {
  const params = await props.searchParams;
  const returnTo = safeReturnTo(first(params.returnTo));
  // The page must still render when the database is down; sign-in then reports the problem.
  if (await getActor().catch(() => null)) redirect(returnTo);

  const error = ERRORS[first(params.error) ?? ""];
  const idle = first(params.reason) === "idle";
  const start = `/api/auth/start?${new URLSearchParams({ returnTo })}`;
  const { text } = await getPublicContent();

  return (
    <div className={styles.page}>
      <div className={styles.art} aria-hidden="true">
        <Image className={styles.bg} src="/images/leadership/timeline.jpg" alt="" fill sizes="45vw" priority />
        <p className={styles.quote}>
          Everything about your <strong>membership</strong>, in one place
        </p>
        <Image className={styles.human} src="/brand/aiesec-human-white.svg" alt="" width={56} height={56} unoptimized />
      </div>
      <main className={styles.panel}>
        <header className={styles.head}>
          <Brand />
          <ThemeToggle />
        </header>
        <div className={styles.box}>
          <h1 className="t-title">Member portal</h1>
          <p className={styles.intro}>
            For members and alumni of AIESEC in Lebanon. Sign in with your AIESEC account, the same one you use for EXPA.
          </p>
          {error && (
            <p className={`alert alert-danger ${styles.notice}`} role="alert">
              <CircleAlert className="ic" aria-hidden />
              {error}
            </p>
          )}
          {idle && !error && (
            <p className={`alert alert-info ${styles.notice}`} role="status">
              <Info className="ic" aria-hidden />
              You were signed out of the admin area after 30 minutes without activity.
            </p>
          )}
          <a className={buttonClass({ size: "lg" }, styles.cta)} href={start}>
            Sign in with AIESEC
            <ArrowRight className="ic" aria-hidden />
          </a>
          <p className={styles.help}>
            Trouble signing in? <a href={`mailto:${text["site.contactEmail"]}`}>Email the platforms team</a>
          </p>
          <section className={styles.reads}>
            <h2>
              <Lock aria-hidden />
              What we read from your AIESEC account
            </h2>
            <ul>
              <li>Your name, EXPA ID and positions, to show the right pages for your role</li>
              <li>Your phone, email, birthday and studies, to fill in your member details. You can change them here.</li>
              <li>Nothing else, such as your address, gender or social profiles. We never see your password.</li>
            </ul>
          </section>
          <p className={styles.alt}>
            Not a member yet? <Link href="/apply">Apply to join</Link>
          </p>
        </div>
        <footer className={styles.foot}>
          <Link href="/privacy">Privacy notice</Link>
          <Link href="/">Back to the public site</Link>
        </footer>
      </main>
    </div>
  );
}
