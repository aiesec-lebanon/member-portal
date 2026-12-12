import { toCsv } from "@/lib/analytics/csv";
import { getActor } from "@/lib/auth/server";
import { lcsTable, reportTerms, seesEveryCommittee } from "@/lib/data/reports";

import { COLUMNS } from "../columns";

// The All LCs table as numbers only, for people who see every committee.
export async function GET(request: Request) {
  const actor = await getActor();
  const now = new Date();
  const term = new URL(request.url).searchParams.get("term") ?? reportTerms(now)[0];
  if (!actor || !seesEveryCommittee(actor) || !reportTerms(now).includes(term)) return new Response("Not found", { status: 404 });
  const table = (await lcsTable(actor, term, now))!;
  const header = ["LC", ...COLUMNS.map((c) => (c.unit === "percent" ? `${c.label} (%)` : c.unit === "hours" ? `${c.label} (h)` : c.label))];
  const rows = [...table.rows, { label: "All LCs", ...table.total }].map((r) => [r.label, ...COLUMNS.map((c) => r[c.key])]);
  return new Response(toCsv([header, ...rows]), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="aiesec-in-lebanon-lcs-${term}.csv"`,
      "cache-control": "private, no-store",
    },
  });
}
