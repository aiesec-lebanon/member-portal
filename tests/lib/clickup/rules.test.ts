import { describe, expect, it } from "vitest";

import { defaultDelivered, deliveredOn, estimateMinutes, isDelivered, listIdFrom, minutesFrom, TOKEN_SHAPE } from "@/lib/clickup/rules";

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
const at = (iso: string) => new Date(iso).getTime();
const now = new Date("2026-12-16T10:00:00Z");

describe("ClickUp rules", () => {
  it("reads a list from its ID, its link or one of its views", () => {
    expect(listIdFrom(" 901817261050 ")).toBe("901817261050");
    expect(listIdFrom("https://app.clickup.com/9018123/v/li/901817261050")).toBe("901817261050");
    expect(listIdFrom("https://app.clickup.com/9018123/v/b/6-901817261050-2?pr=1")).toBe("901817261050");
    expect(listIdFrom("https://app.clickup.com/9018123/v/l/6-901817261050-1")).toBe("901817261050");
    expect(listIdFrom("http://app.clickup.com/9018123/v/li/901817261050")).toBeNull();
    expect(listIdFrom("https://clickup.com.evil.test/v/li/901817261050")).toBeNull();
    expect(listIdFrom("https://app.clickup.com/9018123/home")).toBeNull();
    expect(listIdFrom("list 12")).toBeNull();
  });

  it("only takes personal tokens", () => {
    expect(TOKEN_SHAPE.test("pk_12345678_ABCDEFGHIJ")).toBe(true);
    expect(TOKEN_SHAPE.test("Bearer pk_123")).toBe(false);
    expect(TOKEN_SHAPE.test("pk_1234 5678")).toBe(false);
  });

  it("counts ClickUp's Done and Closed groups as delivered by default, ignoring case", () => {
    const statuses = [
      { name: "to do", type: "open" },
      { name: "in review", type: "custom" },
      { name: "accepted", type: "done" },
      { name: "closed", type: "closed" },
    ];
    expect(defaultDelivered(statuses)).toEqual(["accepted", "closed"]);
    expect(isDelivered("Accepted", ["accepted"])).toBe(true);
    expect(isDelivered("in review", ["accepted"])).toBe(false);
  });

  it("keeps the first day seen delivered, in Beirut time", () => {
    const dates = { doneAt: at("2026-12-03T22:30:00Z"), closedAt: at("2026-12-09T10:00:00Z"), updatedAt: at("2026-12-10T10:00:00Z") };
    expect(deliveredOn(true, dates, null, now)).toEqual(day("2026-12-04"));
    expect(deliveredOn(true, dates, day("2026-12-01"), now)).toEqual(day("2026-12-01"));
    expect(deliveredOn(true, { doneAt: null, closedAt: null, updatedAt: at("2026-12-10T10:00:00Z") }, null, now)).toEqual(day("2026-12-10"));
    expect(deliveredOn(true, { doneAt: null, closedAt: null, updatedAt: null }, null, now)).toEqual(day("2026-12-16"));
    expect(deliveredOn(false, dates, day("2026-12-01"), now)).toBeNull();
  });

  it("turns estimates and typed hours into minutes", () => {
    expect(estimateMinutes(5_400_000)).toBe(90);
    expect(estimateMinutes(null)).toBeNull();
    expect(estimateMinutes(1000)).toBeNull();
    expect(estimateMinutes(1_000 * 60 * 60 * 300)).toBeNull();
    expect(minutesFrom("1.5")).toBe(90);
    expect(minutesFrom("0,25")).toBe(15);
    expect(minutesFrom(" ")).toBeNull();
    expect(minutesFrom("0.1")).toBe("invalid");
    expect(minutesFrom("201")).toBe("invalid");
    expect(minutesFrom("-1")).toBe("invalid");
    expect(minutesFrom("2h")).toBe("invalid");
  });
});
