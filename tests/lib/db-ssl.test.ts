import { describe, expect, it } from "vitest";

import { sslOption } from "@/lib/db";

const CA = "-----BEGIN CERTIFICATE-----\\nabc\\n-----END CERTIFICATE-----";

describe("sslOption", () => {
  it("uses no TLS for a local database, even with a CA set", () => {
    expect(sslOption("postgresql://postgres@127.0.0.1:5432/postgres", CA)).toBeUndefined();
    expect(sslOption("postgresql://postgres@localhost/postgres")).toBeUndefined();
  });

  it("verifies a remote database against the CA, turning escaped newlines into real ones", () => {
    expect(sslOption("postgresql://u:p@db.example.supabase.co:5432/postgres", CA)).toEqual({
      ca: "-----BEGIN CERTIFICATE-----\nabc\n-----END CERTIFICATE-----",
      rejectUnauthorized: true,
    });
  });

  it("still encrypts a remote database without a CA", () => {
    expect(sslOption("postgresql://u:p@db.example.supabase.co:5432/postgres")).toEqual({ rejectUnauthorized: false });
  });

  it("leaves TLS to the URL when it sets sslmode", () => {
    expect(sslOption("postgresql://u:p@db.example.co/postgres?sslmode=verify-full", CA)).toBeUndefined();
  });
});
