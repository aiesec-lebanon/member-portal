import { afterEach, describe, expect, it, vi } from "vitest";

import { createGisClient, GisError } from "@/lib/gis/client";

import { gisPosition, gisStub } from "../../gis-stub";

const URL = "https://gis.test/graphql";

afterEach(() => {
  vi.restoreAllMocks();
});

function quietLogs() {
  return vi.spyOn(console, "error").mockImplementation(() => {});
}

describe("currentPerson", () => {
  it("maps the member and current positions, sending the member's raw token", async () => {
    const stub = gisStub({
      CurrentPerson: () => ({
        data: {
          currentPerson: {
            id: "4410286",
            full_name: " Rana Haddad ",
            meta: { opt_out_of_statistical_data: "true" },
            current_positions: [gisPosition()],
          },
        },
      }),
    });
    const person = await createGisClient({ url: URL, fetch: stub.fetch }).currentPerson("user-token");

    expect(stub.calls[0].authorization).toBe("user-token");
    expect(person).toMatchObject({ id: 4410286, fullName: "Rana Haddad", optOutOfStatistics: true });
    expect(person.positions[0]).toMatchObject({
      id: 901,
      personId: 4410286,
      officeId: 1001,
      officeParentId: 182,
      title: "LCVP Talent Management",
      function: "Talent Management",
      startsOn: new Date("2026-08-01"),
    });
  });
});

describe("currentPersonDetails", () => {
  it("reads only the details fields with the member's token", async () => {
    const stub = gisStub({
      CurrentPersonDetails: () => ({
        data: {
          currentPerson: {
            id: 4410286,
            dob: "2005-03-14",
            email: "masked@example.com",
            contact_detail: { country_code: "+961", phone: 71234567, email: null },
            academic_experiences: [
              { organisation_name: "LAU", title: "BS", start_date: "2024-09-01", end_date: null, backgrounds: [{ name: "Computer Science" }, null] },
            ],
          },
        },
      }),
    });
    const details = await createGisClient({ url: URL, fetch: stub.fetch }).currentPersonDetails("user-token");
    expect(details).toEqual({
      phone: "71234567",
      countryCode: "+961",
      contactEmail: null,
      email: "masked@example.com",
      dob: "2005-03-14",
      academics: [{ organisationName: "LAU", title: "BS", backgrounds: ["Computer Science"], startDate: "2024-09-01", endDate: null }],
    });
    expect(stub.calls).toMatchObject([{ operation: "CurrentPersonDetails", authorization: "user-token" }]);
  });

  it("copes with a member who has no contact or studies on file", async () => {
    const stub = gisStub({ CurrentPersonDetails: () => ({ data: { currentPerson: { id: 1, dob: null, email: null, contact_detail: null, academic_experiences: null } } }) });
    expect(await createGisClient({ url: URL, fetch: stub.fetch }).currentPersonDetails("user-token")).toEqual({
      phone: null,
      countryCode: null,
      contactEmail: null,
      email: null,
      dob: null,
      academics: [],
    });
  });
});

describe("service operations", () => {
  it("pages office children with the service token", async () => {
    const stub = gisStub({
      OfficeChildren: () => ({
        data: { committees: { data: [{ id: 1001, name: "AIESEC in LAU", tag: "LC", parent: { id: 182 } }], paging: { total_pages: 1 } } },
      }),
    });
    const result = await createGisClient({ url: URL, serviceToken: "svc", fetch: stub.fetch }).childOffices([182]);

    expect(stub.calls[0]).toMatchObject({ authorization: "svc", variables: { parentIds: [182], page: 1 } });
    expect(result).toEqual({ offices: [{ id: 1001, name: "AIESEC in LAU", tag: "LC", parentId: 182 }], totalPages: 1 });
  });

  it("asks for an office's positions, including ended ones after a date", async () => {
    const stub = gisStub({
      MemberPositions: () => ({
        data: {
          memberPositions: {
            data: [{ ...gisPosition({ end_date: null }), person: { id: 77, full_name: "Karim N.", meta: null } }],
            paging: { total_pages: 3 },
          },
        },
      }),
    });
    const result = await createGisClient({ url: URL, serviceToken: "svc", fetch: stub.fetch }).officePositions(1001, {
      page: 2,
      endedAfter: new Date("2024-12-11T00:00:00Z"),
    });

    expect(stub.calls[0].variables).toEqual({
      filters: { office_id: 1001, end_date: { from: "2024-12-11" } },
      pagination: { page: 2, per_page: 100 },
    });
    expect(result.totalPages).toBe(3);
    expect(result.positions[0]).toMatchObject({ personId: 77, endsOn: null, person: { id: 77, optOutOfStatistics: false } });
  });

  it("refuses without a service token and makes no request", async () => {
    quietLogs();
    const stub = gisStub({});
    await expect(createGisClient({ url: URL, fetch: stub.fetch }).childOffices([182])).rejects.toBeInstanceOf(GisError);
    expect(stub.calls).toHaveLength(0);
  });
});

describe("failures", () => {
  it("marks a rejected token as unauthorized and never logs it", async () => {
    const errors = quietLogs();
    const stub = gisStub({ CurrentPerson: () => ({ status: 401, errors: [{ message: "invalid_token" }] }) });
    const error = await createGisClient({ url: URL, fetch: stub.fetch })
      .currentPerson("secret-user-token")
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(GisError);
    expect((error as GisError).unauthorized).toBe(true);
    expect(errors.mock.calls.flat().join(" ")).not.toContain("secret-user-token");
  });

  it("rejects GraphQL errors and unexpected shapes", async () => {
    quietLogs();
    const client = createGisClient({
      url: URL,
      serviceToken: "svc",
      fetch: gisStub({
        OfficeChildren: () => ({ errors: [{ message: "boom" }] }),
        MemberPositions: () => ({ data: { memberPositions: { data: [{ id: "x" }] } } }),
      }).fetch,
    });
    await expect(client.childOffices([182])).rejects.toBeInstanceOf(GisError);
    await expect(client.officePositions(1001)).rejects.toBeInstanceOf(GisError);
  });

  it("turns a network failure into a GisError", async () => {
    quietLogs();
    const fetch = (async () => {
      throw new TypeError("fetch failed");
    }) as unknown as typeof globalThis.fetch;
    await expect(createGisClient({ url: URL, serviceToken: "svc", fetch }).childOffices([182])).rejects.toBeInstanceOf(GisError);
  });
});
