import { ArrowLeft, ArrowRight, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { buttonClass } from "@/components/ui/Button";
import { hasDirectory } from "@/lib/access/policy";
import { requireActor } from "@/lib/auth/server";
import { listDirectory, PAGE_SIZE } from "@/lib/data/directory";
import { dayTime, initials, officeLabel } from "@/lib/format";

import styles from "./people.module.css";

export const metadata: Metadata = { title: "People" };

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() || undefined;
const toInt = (value: string | undefined) => (value && /^\d+$/.test(value) ? Number(value) : undefined);

export default async function PeoplePage(props: PageProps<"/app/people">) {
  const actor = await requireActor();
  if (!hasDirectory(actor)) notFound();

  const params = await props.searchParams;
  const filter = { q: first(params.q), officeId: toInt(first(params.office)), fn: first(params.fn), page: toInt(first(params.page)) };
  const d = await listDirectory(actor, filter);

  const pageHref = (page: number) => {
    const query = new URLSearchParams();
    if (filter.q) query.set("q", filter.q);
    if (filter.officeId) query.set("office", String(filter.officeId));
    if (filter.fn) query.set("fn", filter.fn);
    if (page > 1) query.set("page", String(page));
    const qs = query.toString();
    return qs ? `/app/people?${qs}` : "/app/people";
  };
  const where = d.offices.length === 1 ? officeLabel(d.offices[0]) : "AIESEC in Lebanon";
  const from = (d.page - 1) * PAGE_SIZE + 1;

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">All members</h1>
          <p className="sub">
            {d.total} {d.total === 1 ? "person" : "people"} with a position in {where} now
            {d.syncedAt ? `, synced from GIS on ${dayTime(d.syncedAt)}.` : ". Not synced from GIS yet."}
          </p>
        </div>
      </div>

      <form className={styles.filters} role="search" action="/app/people">
        <label className={`search ${styles.search}`}>
          <span className="sr-only">Search by name or EXPA ID</span>
          <Search className="ic" aria-hidden />
          <input className="input" type="search" name="q" defaultValue={filter.q} placeholder="Search by name or EXPA ID" />
        </label>
        {d.offices.length > 1 && (
          <select className={`select ${styles.filter}`} name="office" aria-label="Committee" defaultValue={filter.officeId ?? ""}>
            <option value="">All committees</option>
            {d.offices.map((o) => (
              <option key={o.id} value={o.id}>
                {o.kind === "MC" ? "National board" : officeLabel(o)}
              </option>
            ))}
          </select>
        )}
        {d.functions.length > 1 && (
          <select className={`select ${styles.filter}`} name="fn" aria-label="Function" defaultValue={filter.fn ?? ""}>
            <option value="">All functions</option>
            {d.functions.map((fn) => (
              <option key={fn}>{fn}</option>
            ))}
          </select>
        )}
        <button type="submit" className={buttonClass({ variant: "secondary" })}>
          Search
        </button>
      </form>

      <section className={`card ${styles.tableCard}`} aria-label="Members">
        {d.rows.length === 0 ? (
          <p className={styles.empty}>No one matches these filters.</p>
        ) : (
          <div className={styles.tableScroll}>
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Position</th>
                  <th scope="col">Committee</th>
                </tr>
              </thead>
              <tbody>
                {d.rows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <div className={styles.person}>
                        <span className="avatar avatar-blue" aria-hidden="true">
                          {initials(r.fullName)}
                        </span>
                        <div>
                          {r.canOpen ? <Link href={`/app/people/${r.id}`}>{r.fullName}</Link> : <span className={styles.name}>{r.fullName}</span>}
                          <small>EXPA {r.id}</small>
                        </div>
                      </div>
                    </td>
                    <td>{r.title}</td>
                    <td>{r.office.kind === "MC" ? "National board" : officeLabel(r.office)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {d.total > 0 && (
          <div className={styles.tableFoot}>
            <span>
              {from} to {from + d.rows.length - 1} of {d.total}
            </span>
            {d.pages > 1 && (
              <nav className="pager" aria-label="Pages">
                {d.page > 1 ? (
                  <Link href={pageHref(d.page - 1)} aria-label="Previous page">
                    <ArrowLeft className="ic" aria-hidden />
                  </Link>
                ) : (
                  <span aria-disabled="true">
                    <ArrowLeft className="ic" aria-hidden />
                  </span>
                )}
                {Array.from({ length: d.pages }, (_, i) => i + 1).map((n) => (
                  <Link key={n} href={pageHref(n)} aria-current={n === d.page ? "page" : undefined}>
                    {n}
                  </Link>
                ))}
                {d.page < d.pages ? (
                  <Link href={pageHref(d.page + 1)} aria-label="Next page">
                    <ArrowRight className="ic" aria-hidden />
                  </Link>
                ) : (
                  <span aria-disabled="true">
                    <ArrowRight className="ic" aria-hidden />
                  </span>
                )}
              </nav>
            )}
          </div>
        )}
      </section>
    </>
  );
}
