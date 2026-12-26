"use client";

import { useId, useState } from "react";

import s from "../events.module.css";

type Person = { id: number; fullName: string; committee: string };

// Ticked people stay in the form while the filter hides others.
export function PeoplePicker({ people }: { people: Person[] }) {
  const [query, setQuery] = useState("");
  const [ticked, setTicked] = useState(0);
  const id = useId();
  const words = query.trim().toLowerCase();
  const committees = [...new Set(people.map((p) => p.committee))];
  const shown = (p: Person) => !words || p.fullName.toLowerCase().includes(words);
  return (
    <div className={s.picker}>
      <div className="field">
        <label htmlFor={`${id}-find`}>Find a member</label>
        <input id={`${id}-find`} className="input" type="search" autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <div className={s.pickList} onChange={(e) => setTicked(e.currentTarget.querySelectorAll("input:checked").length)}>
        {committees.map((c) => {
          const here = people.filter((p) => p.committee === c);
          return (
            <fieldset key={c} hidden={!here.some(shown)}>
              {committees.length > 1 && <legend>{c}</legend>}
              {here.map((p) => (
                <label key={p.id} hidden={!shown(p)}>
                  <input type="checkbox" name="person" value={p.id} />
                  <span>{p.fullName}</span>
                </label>
              ))}
            </fieldset>
          );
        })}
        {!people.some(shown) && <p className="t-sm t-muted">No member matches &ldquo;{query.trim()}&rdquo;.</p>}
      </div>
      <p className="t-sm t-muted" aria-live="polite">
        {ticked === 0 ? "Tick everyone who took part." : `${ticked} ticked`}
      </p>
    </div>
  );
}
