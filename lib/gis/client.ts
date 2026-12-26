import "server-only";

import { z } from "zod";

import { env } from "@/lib/env";
import { log } from "@/lib/log";
import type { ExpaDetails } from "@/lib/people/details";

// Closed set of GIS operations. With an entity-wide token GIS gives no isolation, so nothing here takes a query from a caller.

export type GisPosition = {
  id: number;
  personId: number;
  officeId: number;
  officeName: string;
  officeTag: string | null;
  officeParentId: number | null;
  title: string;
  roleName: string | null;
  function: string | null;
  status: string | null;
  startsOn: Date | null;
  endsOn: Date | null;
};

export type GisPerson = { id: number; fullName: string; optOutOfStatistics: boolean };

export type GisOffice = { id: number; name: string; tag: string | null; parentId: number | null };

export class GisError extends Error {
  constructor(
    readonly operation: string,
    readonly status?: number,
  ) {
    super(`GIS ${operation} failed${status ? ` (${status})` : ""}`);
    this.name = "GisError";
  }

  get unauthorized(): boolean {
    return this.status === 401 || this.status === 403;
  }
}

const TIMEOUT_MS = 15_000;
const PAGE_SIZE = 100;

const POSITION_FIELDS = `
  id title status start_date end_date
  office { id name tag parent { id } }
  role { name }
  function { name }`;

const PERSON_FIELDS = "id full_name meta { opt_out_of_statistical_data }";

const QUERIES = {
  CurrentPerson: `query CurrentPerson { currentPerson { ${PERSON_FIELDS} current_positions { ${POSITION_FIELDS} } } }`,
  // Only the fields the member details need; never address, gender or social profiles.
  CurrentPersonDetails: `query CurrentPersonDetails { currentPerson { id dob email contact_detail { country_code phone email }
    academic_experiences { organisation_name title start_date end_date backgrounds { name } } } }`,
  OfficeChildren: `query OfficeChildren($parentIds: [Int], $page: Int) {
    committees(filters: { parent: $parentIds }, pagination: { page: $page, per_page: ${PAGE_SIZE} }) {
      data { id name tag parent { id } } paging { total_pages } } }`,
  MemberPositions: `query MemberPositions($filters: MemberPositionFilter, $pagination: Pagination) {
    memberPositions(filters: $filters, pagination: $pagination) {
      data { ${POSITION_FIELDS} person { ${PERSON_FIELDS} } } paging { total_pages } } }`,
} as const;

type Operation = keyof typeof QUERIES;

const id = z.union([z.number(), z.string()]).transform(Number).pipe(z.number().int().positive());
const text = z.string().nullish();
const named = z.object({ name: text }).nullish();
const paging = z.object({ total_pages: z.number().nullish() }).nullish();

const office = z.object({ id, name: text, tag: text, parent: z.object({ id: id.nullish() }).nullish() });
const person = z.object({ id, full_name: text, meta: z.object({ opt_out_of_statistical_data: text }).nullish() });
const position = z.object({
  id,
  title: text,
  status: text,
  start_date: text,
  end_date: text,
  office,
  role: named,
  function: named,
});

const scalar = z.union([z.string(), z.number()]).transform(String).nullish();
const details = z.object({
  id,
  dob: text,
  email: text,
  contact_detail: z.object({ country_code: scalar, phone: scalar, email: text }).nullish(),
  academic_experiences: z
    .array(z.object({ organisation_name: text, title: text, start_date: text, end_date: text, backgrounds: z.array(named).nullish() }))
    .nullish(),
});

const responses = {
  CurrentPersonDetails: z.object({ currentPerson: details }),
  CurrentPerson: z.object({ currentPerson: person.extend({ current_positions: z.array(position).nullish() }) }),
  OfficeChildren: z.object({ committees: z.object({ data: z.array(office).nullish(), paging }) }),
  MemberPositions: z.object({
    memberPositions: z.object({ data: z.array(position.extend({ person })).nullish(), paging }),
  }),
};

function date(value: string | null | undefined): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function toOffice(o: z.infer<typeof office>): GisOffice {
  return { id: o.id, name: o.name?.trim() || `Office ${o.id}`, tag: o.tag ?? null, parentId: o.parent?.id ?? null };
}

function toPerson(p: z.infer<typeof person>): GisPerson {
  const optOut = (p.meta?.opt_out_of_statistical_data ?? "").trim().toLowerCase();
  return {
    id: p.id,
    fullName: p.full_name?.trim() || `Person ${p.id}`,
    optOutOfStatistics: ["true", "1", "yes", "t", "y"].includes(optOut),
  };
}

function toPosition(p: z.infer<typeof position>, personId: number): GisPosition {
  const o = toOffice(p.office);
  return {
    id: p.id,
    personId,
    officeId: o.id,
    officeName: o.name,
    officeTag: o.tag,
    officeParentId: o.parentId,
    title: p.title?.trim() ?? "",
    roleName: p.role?.name ?? null,
    function: p.function?.name ?? null,
    status: p.status ?? null,
    startsOn: date(p.start_date),
    endsOn: date(p.end_date),
  };
}

export type GisClientOptions = { url: string; serviceToken?: string; fetch?: typeof fetch };

export function createGisClient({ url, serviceToken, fetch: fetchFn = fetch }: GisClientOptions) {
  async function request<O extends Operation>(
    operation: O,
    token: string | undefined,
    variables: Record<string, unknown> = {},
  ): Promise<z.infer<(typeof responses)[O]>> {
    if (!token) {
      log.error("gis.no_token", { operation });
      throw new GisError(operation);
    }
    let response: Response;
    try {
      response = await fetchFn(url, {
        method: "POST",
        // GIS rejects a "Bearer" prefix.
        headers: { "Content-Type": "application/json", Authorization: token },
        body: JSON.stringify({ query: QUERIES[operation], variables, operationName: operation }),
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      log.error("gis.unreachable", { operation, error });
      throw new GisError(operation);
    }
    const body = (await response.json().catch(() => null)) as { data?: unknown; errors?: { message?: string }[] } | null;
    const parsed = responses[operation].safeParse(body?.data);
    if (!response.ok || body?.errors?.length || !parsed.success) {
      log.error("gis.failed", {
        operation,
        status: response.status,
        message: body?.errors?.map((e) => e.message ?? "").join("; ").slice(0, 300),
        invalidShape: !parsed.success && response.ok && !body?.errors?.length,
      });
      throw new GisError(operation, response.ok ? undefined : response.status);
    }
    return parsed.data as z.infer<(typeof responses)[O]>;
  }

  return {
    // The member's own token is used for these two calls at sign-in only, and never stored.
    async currentPerson(userToken: string): Promise<GisPerson & { positions: GisPosition[] }> {
      const { currentPerson: p } = await request("CurrentPerson", userToken);
      return { ...toPerson(p), positions: (p.current_positions ?? []).map((pos) => toPosition(pos, p.id)) };
    },

    async currentPersonDetails(userToken: string): Promise<ExpaDetails> {
      const { currentPerson: p } = await request("CurrentPersonDetails", userToken);
      return {
        phone: p.contact_detail?.phone ?? null,
        countryCode: p.contact_detail?.country_code ?? null,
        contactEmail: p.contact_detail?.email ?? null,
        email: p.email ?? null,
        dob: p.dob ?? null,
        academics: (p.academic_experiences ?? []).map((a) => ({
          organisationName: a.organisation_name ?? null,
          title: a.title ?? null,
          backgrounds: (a.backgrounds ?? []).flatMap((b) => (b?.name ? [b.name] : [])),
          startDate: a.start_date ?? null,
          endDate: a.end_date ?? null,
        })),
      };
    },

    async childOffices(parentIds: number[], page = 1): Promise<{ offices: GisOffice[]; totalPages: number }> {
      const { committees } = await request("OfficeChildren", serviceToken, { parentIds, page });
      return { offices: (committees.data ?? []).map(toOffice), totalPages: committees.paging?.total_pages ?? 0 };
    },

    // No status filter, so ended positions come back too: they are the MC-to-MC history.
    async officePositions(
      officeId: number,
      { page = 1, endedAfter }: { page?: number; endedAfter?: Date } = {},
    ): Promise<{ positions: (GisPosition & { person: GisPerson })[]; totalPages: number }> {
      const filters = { office_id: officeId, ...(endedAfter && { end_date: { from: endedAfter.toISOString().slice(0, 10) } }) };
      const { memberPositions } = await request("MemberPositions", serviceToken, {
        filters,
        pagination: { page, per_page: PAGE_SIZE },
      });
      return {
        positions: (memberPositions.data ?? []).map((p) => ({ ...toPosition(p, p.person.id), person: toPerson(p.person) })),
        totalPages: memberPositions.paging?.total_pages ?? 0,
      };
    },
  };
}

export type GisClient = ReturnType<typeof createGisClient>;

let cached: GisClient | undefined;

export function gis(): GisClient {
  const { GIS_GRAPHQL_URL, GIS_SERVICE_TOKEN } = env();
  cached ??= createGisClient({ url: GIS_GRAPHQL_URL, serviceToken: GIS_SERVICE_TOKEN });
  return cached;
}
