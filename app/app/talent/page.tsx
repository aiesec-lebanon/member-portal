import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { SelectNav } from "@/components/app/SelectNav";
import { requireActor } from "@/lib/auth/server";
import { talentBoard, talentOffices } from "@/lib/data/talent";
import { functionName } from "@/lib/format";
import { roleLabel } from "@/lib/growth/rules";
import { AIMS } from "@/lib/growth/values";

import s from "../growth/growth.module.css";
import { first, toInt } from "../people/shared";

export const metadata: Metadata = { title: "Next term" };

const person = (p: { id: number; fullName: string }) => <Link href={`/app/people/${p.id}`}>{p.fullName}</Link>;

export default async function TalentPage(props: PageProps<"/app/talent">) {
  const actor = await requireActor();
  const offices = await talentOffices(actor);
  if (offices.length === 0) notFound();
  const lc = toInt(first((await props.searchParams).lc));
  const office = offices.find((o) => o.id === lc) ?? offices[0];
  const board = await talentBoard(actor, office.id);

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">Next term</h1>
          <p className="t-muted">
            What people in {office.label} would like to do in {board.term}. {board.answered} of {board.total} have said.
          </p>
        </div>
        {offices.length > 1 && <SelectNav label="Committee" value={`/app/talent?lc=${office.id}`} options={offices.map((o) => ({ href: `/app/talent?lc=${o.id}`, label: o.label }))} />}
      </div>
      <div className="split">
        <div className="stack">
          <section className="card" aria-labelledby="lead">
            <div className="card-head">
              <h2 id="lead">Want to lead</h2>
            </div>
            {board.candidates.length === 0 ? (
              <p className={s.empty}>Nobody has asked to lead yet. Members say what they&apos;d like on Your growth, under Next term.</p>
            ) : (
              <div className={s.scroll}>
                <table className={`${s.board} ${s.wide}`}>
                  <thead>
                    <tr>
                      <th scope="col">Person</th>
                      <th scope="col">Would like to</th>
                      <th scope="col">Terms</th>
                      <th scope="col">Hours this term</th>
                      <th scope="col">Attendance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {board.candidates.map((c) => (
                      <tr key={c.id}>
                        <td>
                          {person(c)}
                          <div className={s.why}>Now {roleLabel(c.role, c.title)}</div>
                          {c.why && <div className={s.why}>{c.why}</div>}
                        </td>
                        <td>
                          {AIMS[c.aim]}
                          {c.function && `, ${functionName(c.function)}`}
                        </td>
                        <td>{c.terms}</td>
                        <td>{c.hours.toLocaleString("en-GB")}</td>
                        <td>{c.rate === null ? "No meetings yet" : `${c.rate}%`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          <section className="card" aria-labelledby="seats">
            <div className="card-head">
              <h2 id="seats">Leaders now, and who wants their role</h2>
            </div>
            {board.seats.length === 0 ? (
              <p className={s.empty}>No leaders found in this committee.</p>
            ) : (
              <ul className={s.list}>
                {board.seats.map((seat) => (
                  <li key={`${seat.id}-${roleLabel(seat.role, seat.title)}`}>
                    <div className={s.itemHead}>
                      <h3>{roleLabel(seat.role, seat.title)}</h3>
                      <span className="t-sm t-muted">{seat.fullName}</span>
                    </div>
                    <p className={seat.wanted.length ? undefined : "t-muted"}>
                      {seat.wanted.length ? <>Wanted by {seat.wanted.map((w, i) => [i > 0 && ", ", <span key={w.id}>{person(w)}</span>])}</> : "Nobody has asked for this role yet."}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <div className="stack">
          <section className="card" aria-labelledby="stepping">
            <div className="card-head">
              <h2 id="stepping">Stepping back</h2>
            </div>
            {board.steppingBack.length === 0 ? (
              <p className={s.empty}>Nobody has said they&apos;re stepping back.</p>
            ) : (
              <ul className={s.list}>
                {board.steppingBack.map((p) => (
                  <li key={p.id}>
                    {person(p)}
                    {p.why && <p className="t-muted">{p.why}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>
          {board.unsure.length > 0 && (
            <section className="card" aria-labelledby="unsure">
              <div className="card-head">
                <h2 id="unsure">Not sure yet</h2>
              </div>
              <ul className={s.list}>
                {board.unsure.map((p) => (
                  <li key={p.id}>{person(p)}</li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
