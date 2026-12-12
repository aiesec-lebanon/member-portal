import Link from "next/link";

import { ActionForm, ChoiceField, SaveButton, TextField } from "@/components/app/forms";
import type { myAnnouncements } from "@/lib/data/announcements";
import type { pulsesToAnswer } from "@/lib/data/pulse";
import type { recentlyRecognised } from "@/lib/data/recognition";
import { PULSE_QUESTION, PULSE_SCALE, VALUES } from "@/lib/engagement/values";
import { dayMonth } from "@/lib/format";

import { answerPulseAction } from "./check-ins/actions";
import s from "./engagement.module.css";

const SCALE = PULSE_SCALE.map((label, i) => ({ value: String(i + 1), label }));

export function PulseCards({ pulses }: { pulses: Awaited<ReturnType<typeof pulsesToAnswer>> }) {
  return pulses.map((p) => (
    <section key={p.id} className={`card max-w-3xl ${s.homeCard}`} aria-labelledby={`pulse-${p.id}`}>
      <div className="card-head">
        <h2 id={`pulse-${p.id}`}>A quick check-in from {p.committee}</h2>
      </div>
      <ActionForm action={answerPulseAction.bind(null, p.id)} className={s.body}>
        <ChoiceField name="score" label={PULSE_QUESTION} options={SCALE} className={s.scale} />
        <TextField name="comment" label="Anything we should know?" hint={`Optional. Saved without your name. Open until ${dayMonth(p.closesAt)}.`} long max={500} value="" />
        <div>
          <SaveButton>Send</SaveButton>
        </div>
      </ActionForm>
    </section>
  ));
}

export function AnnouncementsCard({ items }: { items: Awaited<ReturnType<typeof myAnnouncements>> }) {
  if (items.length === 0) return null;
  return (
    <section className={`card max-w-3xl ${s.homeCard}`} aria-labelledby="announcements">
      <div className="card-head">
        <h2 id="announcements">Announcements</h2>
        <Link href="/app/announcements" className="t-sm">
          All announcements
        </Link>
      </div>
      <ul className={s.homeList}>
        {items.map((a) => (
          <li key={a.id}>
            <h3>{a.title}</h3>
            <p>{a.body}</p>
            <span className="t-sm t-muted">
              {a.committee}
              {a.link && (
                <>
                  {" · "}
                  <a href={a.link} target="_blank" rel="noopener noreferrer">
                    Open link<span className="sr-only"> for {a.title} (opens in a new tab)</span>
                  </a>
                </>
              )}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function RecognisedCard({ items }: { items: Awaited<ReturnType<typeof recentlyRecognised>> }) {
  if (items.length === 0) return null;
  return (
    <section className={`card max-w-3xl ${s.homeCard}`} aria-labelledby="recognised">
      <div className="card-head">
        <h2 id="recognised">You were recognised</h2>
        <Link href="/app/recognition" className="t-sm">
          Recognition
        </Link>
      </div>
      <ul className={s.homeList}>
        {items.map((r) => (
          <li key={r.id}>
            <p>{r.message}</p>
            <span className="t-sm t-muted">
              {r.giver}, for {VALUES[r.value].toLowerCase()}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
