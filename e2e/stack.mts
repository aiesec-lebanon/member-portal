// Runs the app against an in-memory Postgres and stand-ins for AIESEC sign-in and GIS.
import { spawn } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { join } from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

export const PORTS = { app: 3200, db: 54329, stub: 4010 };

const pg = await PGlite.create();
const migrations = readdirSync("prisma/migrations", { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
for (const dir of migrations) await pg.exec(readFileSync(join("prisma/migrations", dir, "migration.sql"), "utf8"));
await pg.exec(`INSERT INTO offices (id, name, kind, parent_id, updated_at) VALUES
  (182, 'AIESEC in Lebanon', 'MC', NULL, now()), (1001, 'AIESEC in LAU', 'LC', 182, now()), (1002, 'AIESEC in AUB', 'LC', 182, now())`);
await new PGLiteSocketServer({ db: pg, port: PORTS.db, maxConnections: 20 }).start();

// Office 9999 is a committee in another country.
const NAMES: Record<number, string> = { 1002: "AIESEC in AUB" };
const office = (id: number) =>
  id === 182 ? { id, name: "AIESEC in Lebanon", tag: "MC", parent: null } : { id, name: NAMES[id] ?? `Office ${id}`, tag: "LC", parent: { id: id === 9999 ? 500 : 182 } };
type StubPerson = { id: number; name: string; officeId: number; title: string; role: string; fn: string; startsOn?: string; endsOn?: string };
const daysFromToday = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
const people: Record<string, StubPerson> = {
  member: { id: 42, name: "Test Member", officeId: 1001, title: "Team Member", role: "TM", fn: "Marketing" },
  leader: { id: 43, name: "Lea Leader", officeId: 1001, title: "LCVP Marketing", role: "LCVP", fn: "Marketing" },
  admin: { id: 45, name: "Ada Admin", officeId: 182, title: "MCM IM", role: "MCM", fn: "Information Management" },
  leaver: { id: 46, name: "Lina Leaver", officeId: 1001, title: "Team Member", role: "TM", fn: "Finance" },
  outsider: { id: 77, name: "Out Sider", officeId: 9999, title: "Team Member", role: "TM", fn: "Marketing" },
  mxp: { id: 47, name: "Rami Khoury", officeId: 1002, title: "LCVP Member Experience", role: "LCVP", fn: "Member Experience" },
  mcvp: { id: 48, name: "Hala Itani", officeId: 182, title: "MCVP Member Experience", role: "MCVP", fn: "Member Experience" },
  newcomer: { id: 49, name: "Nadia Haddad", officeId: 1002, title: "Team Member", role: "TM", fn: "Marketing", startsOn: daysFromToday(-10) },
  outgoing: { id: 50, name: "Omar Saleh", officeId: 1002, title: "Team Leader", role: "TL", fn: "Marketing", startsOn: "2025-08-01", endsOn: daysFromToday(-3) },
};
const finance: StubPerson = { id: 44, name: "Sara Finance", officeId: 1001, title: "Team Member", role: "TM", fn: "Finance" };

const gisPosition = (p: StubPerson) => ({
  id: p.id * 10,
  title: p.title,
  status: "active",
  start_date: p.startsOn ?? "2026-08-01",
  end_date: p.endsOn ?? "2027-07-31",
  office: office(p.officeId),
  role: { name: p.role },
  function: { name: p.fn },
});
let scenario = "member";
let sheetsDown = false;
const applications: unknown[] = [];

function json(res: ServerResponse, body: unknown) {
  res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(body));
}

async function body(req: IncomingMessage): Promise<string> {
  let text = "";
  for await (const chunk of req) text += chunk;
  return text;
}

function graphql(operation: string, token: string, variables: Record<string, unknown>) {
  if (operation === "CurrentPerson") {
    const person = people[token.replace("token-", "")];
    return { currentPerson: { id: person.id, full_name: person.name, meta: null, current_positions: [gisPosition(person)] } };
  }
  if (operation === "CurrentPersonDetails") {
    const person = people[token.replace("token-", "")];
    const held = person.id === 42;
    return {
      currentPerson: {
        id: person.id,
        dob: held ? "2005-03-14" : null,
        email: null,
        contact_detail: held ? { country_code: "+961", phone: "71 234 567", email: "test.member@example.com" } : null,
        academic_experiences: held
          ? [{ organisation_name: "Lebanese American University", title: "BS", start_date: "2024-09-01", end_date: "2028-06-30", backgrounds: [{ name: "Computer Science" }] }]
          : [],
      },
    };
  }
  if (operation === "OfficeChildren") {
    const parents = variables.parentIds as number[];
    return { committees: { data: parents.includes(182) ? [office(1001)] : [], paging: { total_pages: 1 } } };
  }
  const filters = variables.filters as { office_id?: number } | undefined;
  const members = filters?.office_id === 1001 ? [people.member, people.leader, finance] : [];
  const data = members.map((p) => ({ ...gisPosition(p), person: { id: p.id, full_name: p.name, meta: null } }));
  return { memberPositions: { data, paging: { total_pages: 1 } } };
}

createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://127.0.0.1:${PORTS.stub}`);
  if (url.pathname === "/__scenario") {
    scenario = url.searchParams.get("name") ?? "member";
    return res.end("ok");
  }
  if (url.pathname === "/sheets") {
    if (req.method === "GET") return json(res, applications);
    if (sheetsDown) return res.writeHead(500).end();
    applications.push(JSON.parse(await body(req)));
    return res.end("ok");
  }
  if (url.pathname === "/__sheets") {
    sheetsDown = url.searchParams.get("down") === "1";
    return res.end("ok");
  }
  if (url.pathname === "/oauth/authorize") {
    const back = new URL(url.searchParams.get("redirect_uri") ?? "");
    back.searchParams.set("state", url.searchParams.get("state") ?? "");
    if (scenario === "cancel") back.searchParams.set("error", "access_denied");
    else back.searchParams.set("code", `code-${scenario}`);
    return res.writeHead(302, { location: back.toString() }).end();
  }
  if (url.pathname === "/oauth/token") {
    const code = new URLSearchParams(await body(req)).get("code") ?? "";
    return json(res, { access_token: code.replace("code-", "token-") });
  }
  if (url.pathname === "/graphql") {
    const { operationName, variables } = JSON.parse(await body(req));
    return json(res, { data: graphql(operationName, req.headers.authorization ?? "", variables) });
  }
  res.writeHead(404).end();
}).listen(PORTS.stub, "127.0.0.1");

const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-p", String(PORTS.app)], {
  stdio: "inherit",
  env: {
    ...process.env,
    DATABASE_URL: `postgresql://postgres@127.0.0.1:${PORTS.db}/postgres`,
    DATABASE_POOL_MAX: "1",
    DATABASE_CA_CERT: "",
    NEXT_DIST_DIR: ".next-e2e",
    GOOGLE_SCRIPT_URL: `http://127.0.0.1:${PORTS.stub}/sheets`,
    GIS_GRAPHQL_URL: `http://127.0.0.1:${PORTS.stub}/graphql`,
    GIS_SERVICE_TOKEN: "e2e-service-token",
    AIESEC_AUTH_URL: `http://127.0.0.1:${PORTS.stub}/oauth`,
    AIESEC_CLIENT_ID: "e2e",
    AIESEC_CLIENT_SECRET: "e2e-client-secret",
    AIESEC_REDIRECT_URI: `http://localhost:${PORTS.app}/api/auth/callback`,
    SESSION_SECRET: "e2e-session-secret-at-least-32-characters",
    CRON_SECRET: "e2e-cron-secret-at-least-32-characters-long",
    FORMS_WEBHOOK_SECRET: "e2e-forms-webhook-secret",
    VIEW_AS: "on",
    VERCEL_ENV: "",
  },
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    app.kill();
    process.exit(0);
  });
}
