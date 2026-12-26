import { Check, CircleAlert, CircleCheck, CircleX, Minus, X } from "lucide-react";
import type { Metadata } from "next";
import { connection } from "next/server";
import type { ReactNode } from "react";

import { SiteHeader } from "@/components/site/SiteHeader";
import { platformHealth } from "@/lib/data/health";
import { beirutClock, dayMonthUtc, dayTime } from "@/lib/format";
import { type DayOutcome, type Health, overall } from "@/lib/platform/health";
import { cn } from "@/lib/utils";

import s from "./status.module.css";

export const metadata: Metadata = {
  title: "Platform status",
  description: "Whether the AIESEC in Lebanon member portal is working right now.",
};

const HEADLINE = {
  ok: { alert: "alert-success", Icon: CircleCheck, text: "Everything is working" },
  degraded: { alert: "alert-warning", Icon: CircleAlert, text: "Some parts have problems" },
  down: { alert: "alert-danger", Icon: CircleX, text: "The portal is down" },
} as const;

const DAY: Record<DayOutcome, { label: string; icon: ReactNode }> = {
  updated: { label: "Updated", icon: <Check className="ic" aria-hidden /> },
  failed: { label: "Failed", icon: <X className="ic" aria-hidden /> },
  missed: { label: "Didn't run", icon: <Minus className="ic" aria-hidden /> },
  waiting: { label: "Not yet", icon: null },
};

type Tag = { tone: "success" | "warning" | "danger" | "neutral"; text: string };

function updatesTag(updates: Health["updates"]): Tag {
  switch (updates) {
    case "ok":
      return { tone: "success", text: "Up to date" };
    case "late":
      return { tone: "warning", text: "Late" };
    case "failed":
      return { tone: "warning", text: "Last update failed" };
    case "none":
      return { tone: "neutral", text: "No updates yet" };
    default:
      return { tone: "neutral", text: "Can't check" };
  }
}

function Part({ name, about, tag, children }: { name: string; about: string; tag: Tag; children?: ReactNode }) {
  return (
    <li className={cn("card", s.part)}>
      <div className={s.partHead}>
        <h2>{name}</h2>
        <span className={`tag tag-${tag.tone}`}>{tag.text}</span>
      </div>
      <p className="t-muted">{about}</p>
      {children}
    </li>
  );
}

export default async function StatusPage() {
  await connection();
  const health = await platformHealth();
  const { alert, Icon, text } = HEADLINE[overall(health)];
  const up = (ok: boolean, bad: string): Tag => (ok ? { tone: "success", text: "Working" } : { tone: "danger", text: bad });

  return (
    <>
      <SiteHeader back />
      <main id="main" className={s.main}>
        <div className="wrap">
          <h1 className="t-title">Platform status</h1>
          <p className="t-lead">Whether the AIESEC in Lebanon member portal is working right now.</p>

          <div className={cn("alert", alert, s.headline)} role="status">
            <Icon className="ic" aria-hidden />
            <div>
              <strong>{text}</strong>
              <p className="t-sm t-muted">Checked at {beirutClock(new Date(health.checkedAt))}, Beirut time. Checked again at most once a minute.</p>
            </div>
          </div>

          <ul className={s.parts}>
            <Part name="Member portal" about="Signing in, opening pages and saving changes." tag={up(health.database === "ok", "Down")} />
            <Part name="AIESEC sign-in" about="The AIESEC account page members sign in with." tag={up(health.signIn === "ok", "Not answering")} />
            <Part name="Member updates from AIESEC" about="Each night the portal copies members and their roles from AIESEC's member data." tag={updatesTag(health.updates)}>
              {health.lastUpdate && <p className="t-sm">Last updated {dayTime(new Date(health.lastUpdate))}.</p>}
              {health.days.length > 0 && (
                <div className={s.history}>
                  <h3 className="t-sm">Last {health.days.length} days</h3>
                  <ol className={s.days}>
                    {health.days.map(({ day, outcome }) => {
                      const label = `${dayMonthUtc(new Date(`${day}T00:00:00Z`))}: ${DAY[outcome].label}`;
                      return (
                        <li key={day} className={cn(s.day, s[outcome])} title={label}>
                          {DAY[outcome].icon}
                          <span className="sr-only">{label}</span>
                        </li>
                      );
                    })}
                  </ol>
                  <div className={s.ends} aria-hidden>
                    <span>{dayMonthUtc(new Date(`${health.days[0].day}T00:00:00Z`))}</span>
                    <span>Today</span>
                  </div>
                  <ul className={s.legend} aria-label="Key">
                    {(Object.keys(DAY) as DayOutcome[]).map((o) => (
                      <li key={o}>
                        <span className={cn(s.day, s.key, s[o])} aria-hidden>
                          {DAY[o].icon}
                        </span>
                        {DAY[o].label}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Part>
          </ul>
        </div>
      </main>
    </>
  );
}
