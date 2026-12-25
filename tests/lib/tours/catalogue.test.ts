import { readdirSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { isTour, TOURS, tourFor } from "@/lib/tours";

const routes = readdirSync("app/app", { recursive: true, encoding: "utf8" })
  .map((file) => file.replaceAll("\\", "/"))
  .filter((file) => file === "page.tsx" || file.endsWith("/page.tsx"))
  .map((file) => `/app/${file.replace(/\/?page\.tsx$/, "")}`.replace(/\/$/, ""))
  .sort();

describe("tourFor", () => {
  it("picks the route with the most fixed parts", () => {
    expect(tourFor("/app/events/new")?.path).toBe("/app/events/new");
    expect(tourFor("/app/events/3f0c2a4e")?.path).toBe("/app/events/[id]");
    expect(tourFor("/app/events/3f0c2a4e/edit")?.path).toBe("/app/events/[id]/edit");
    expect(tourFor("/app/hours/")?.path).toBe("/app/hours");
    expect(tourFor("/app")?.path).toBe("/app");
  });

  it("finds nothing outside the app's pages", () => {
    expect(tourFor("/signin")).toBeUndefined();
    expect(tourFor("/app/people/42/more")).toBeUndefined();
    expect(isTour("/app/hours")).toBe(true);
    expect(isTour("/app/nowhere")).toBe(false);
  });
});

describe("the catalogue", () => {
  it("has one tour for every page", () => {
    const paths = TOURS.map((t) => t.path).sort();
    expect(new Set(paths).size).toBe(paths.length);
    expect(paths).toEqual(routes);
  });

  it.each(TOURS.map((t) => [t.path, t] as const))("%s starts with what the page is for, then points at its parts", (_, tour) => {
    const [intro, ...rest] = tour.steps;
    expect(intro.target).toBeUndefined();
    expect(rest.length).toBeGreaterThanOrEqual(2);
    expect(rest.length).toBeLessThanOrEqual(6);
    expect(rest.every((s) => s.target)).toBe(true);
    expect(new Set(rest.map((s) => s.target)).size).toBe(rest.length);
  });

  it.each(TOURS.map((t) => [t.path, t] as const))("%s keeps to the writing rules", (_, tour) => {
    for (const step of tour.steps) {
      expect(step.title.length, step.title).toBeLessThanOrEqual(32);
      expect(step.body.length, step.body).toBeLessThanOrEqual(140);
      expect(`${step.title} ${step.body}`).not.toMatch(/[—–!]|\bclick(?!up)|\bTM\b|AIESEC Lebanon|\bhere you can|\bthis is where|\bwelcome to|\bthis section/i);
      expect(step.target ?? "").not.toMatch(/module__|«|:r[0-9a-z]+:/);
    }
  });
});
