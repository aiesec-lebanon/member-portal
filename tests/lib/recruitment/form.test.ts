import { createHmac } from "node:crypto";

import { describe, expect, it } from "vitest";

import { fillTemplate, mailtoLink } from "@/lib/recruitment/defaults";
import { formsEvent, readApplication } from "@/lib/recruitment/form";
import { deleteOn, openRoundNotice, roundFor, roundState } from "@/lib/recruitment/rounds";
import { verifySignature } from "@/lib/recruitment/signature";
import { formSlug } from "@/lib/site";

const SECRET = "whsec_test_secret_value";
const sign = (timestamp: number, body: string) => `v1=${createHmac("sha256", SECRET).update(`${timestamp}.${body}`).digest("hex")}`;

describe("verifySignature", () => {
  const now = 1_797_000_000_000;
  const ts = now / 1000;

  it("accepts the AIESEC Forms signature of the exact body", () => {
    expect(verifySignature(SECRET, String(ts), sign(ts, "{}"), "{}", now)).toBe(true);
  });

  it("refuses a changed body, another secret, a missing header or a stale timestamp", () => {
    expect(verifySignature(SECRET, String(ts), sign(ts, "{}"), "{ }", now)).toBe(false);
    expect(verifySignature("other_secret_value", String(ts), sign(ts, "{}"), "{}", now)).toBe(false);
    expect(verifySignature(SECRET, null, sign(ts, "{}"), "{}", now)).toBe(false);
    expect(verifySignature(SECRET, String(ts), null, "{}", now)).toBe(false);
    expect(verifySignature(SECRET, String(ts - 301), sign(ts - 301, "{}"), "{}", now)).toBe(false);
    expect(verifySignature(SECRET, String(ts + 301), sign(ts + 301, "{}"), "{}", now)).toBe(false);
    expect(verifySignature(SECRET, "12a", sign(ts, "{}"), "{}", now)).toBe(false);
  });
});

const answers = [
  { fieldId: "f_1", label: "Full name", type: "short_text", value: "  Lea Haddad " },
  { fieldId: "f_2", label: "Email", type: "email", value: "Lea@Example.com" },
  { fieldId: "f_3", label: "Phone", type: "phone", value: "+961 3 482 119" },
  { fieldId: "f_4", label: "Date of birth", type: "date", value: "2006-05-14" },
  { fieldId: "f_5", label: "University", type: "dropdown", value: "Lebanese American University" },
  { fieldId: "f_6", label: "Field of study", type: "short_text", value: null },
  { fieldId: "f_7", label: "Which area interests you most?", type: "multiple_choice", value: "Marketing" },
  { fieldId: "f_8", label: "Why do you want to join AIESEC?", type: "long_text", value: "To lead a team." },
  { fieldId: "f_9", label: "CV", type: "file_upload", value: [{ name: "cv.pdf", url: "https://drive.google.com/file/d/abc/view", size: 1, mimeType: "application/pdf" }] },
  { fieldId: "f_10", label: "Keep for the next round", type: "consent", value: true },
  { fieldId: "f_11", label: "Privacy", type: "statement", value: null },
  { fieldId: "f_12", label: "How did you hear about us?", type: "checkboxes", value: ["Instagram", "A friend"] },
];
const event = (list = answers) =>
  formsEvent.parse({ event: "response.created", responseId: "resp_1", submittedAt: "2026-11-19T20:14:00.000Z", form: { id: "f", title: "t", slug: "s" }, respondent: null, answers: list });

describe("readApplication", () => {
  it("reads the questions of the setup guide by their titles", () => {
    const parsed = event();
    if (parsed.event !== "response.created") throw new Error("expected a response");
    expect(readApplication(parsed)).toEqual({
      responseId: "resp_1",
      submittedAt: new Date("2026-11-19T20:14:00.000Z"),
      fullName: "Lea Haddad",
      email: "lea@example.com",
      phone: "+961 3 482 119",
      birthday: new Date("2006-05-14T00:00:00Z"),
      university: "Lebanese American University",
      fieldOfStudy: null,
      area: "Marketing",
      motivation: "To lead a team.",
      cvUrl: "https://drive.google.com/file/d/abc/view",
      keep: true,
      otherAnswers: [{ label: "How did you hear about us?", value: "Instagram, A friend" }],
    });
  });

  it("falls back to question types, and keeps only https links", () => {
    const parsed = event([
      { fieldId: "a", label: "Your email", type: "email", value: "x@y.co" },
      { fieldId: "b", label: "Attach your CV", type: "file_upload", value: [{ name: "x", url: "javascript:alert(1)", size: 1, mimeType: "x" }] },
    ]);
    if (parsed.event !== "response.created") throw new Error("expected a response");
    const read = readApplication(parsed);
    expect(read).toMatchObject({ email: "x@y.co", cvUrl: null, fullName: "Name missing", keep: false });
  });

  it("knows a test delivery and refuses anything else", () => {
    expect(formsEvent.parse({ event: "test", testId: "t", formId: "f", sentAt: "now" }).event).toBe("test");
    expect(formsEvent.safeParse({ event: "response.deleted" }).success).toBe(false);
    expect(formsEvent.safeParse({ event: "response.created", responseId: "r", submittedAt: "yesterday", answers: [] }).success).toBe(false);
  });
});

const round = (name: string, opens: string, closes: string) => ({ id: name, name, opensOn: new Date(`${opens}T00:00:00Z`), closesOn: new Date(`${closes}T00:00:00Z`) });
const spring = round("Spring 2027", "2027-02-01", "2027-03-01");
const fall = round("Fall 2026", "2026-10-20", "2026-11-20");

describe("rounds", () => {
  it("puts an application in the latest round that has opened, in Beirut time", () => {
    expect(roundFor([spring, fall], new Date("2026-11-19T20:00:00Z"))?.name).toBe("Fall 2026");
    expect(roundFor([spring, fall], new Date("2026-12-12T10:00:00Z"))?.name).toBe("Fall 2026");
    // 23:30 on 31 January in UTC is already 1 February in Beirut.
    expect(roundFor([spring, fall], new Date("2027-01-31T23:30:00Z"))?.name).toBe("Spring 2027");
  });

  it("uses the next round before any has opened, and none when there are no rounds", () => {
    expect(roundFor([spring], new Date("2026-12-12T10:00:00Z"))?.name).toBe("Spring 2027");
    expect(roundFor([], new Date())).toBeNull();
  });

  it("says whether a round is upcoming, open or closed, the close date included", () => {
    expect(roundState(spring, new Date("2026-12-12T10:00:00Z"))).toBe("upcoming");
    expect(roundState(fall, new Date("2026-11-20T21:00:00Z"))).toBe("open");
    expect(roundState(fall, new Date("2026-11-20T22:30:00Z"))).toBe("closed");
  });

  it("keeps applications 3 months after the round closes, or 12 when kept", () => {
    expect(deleteOn(fall.closesOn, false)).toEqual(new Date("2027-02-20T00:00:00Z"));
    expect(deleteOn(fall.closesOn, true)).toEqual(new Date("2027-11-20T00:00:00Z"));
  });
});

describe("email templates", () => {
  it("fills what it knows and leaves the rest for the sender", () => {
    expect(fillTemplate("Hi {first name}, on {interview time}. {unknown}", { "first name": "Lea", "interview time": null })).toBe(
      "Hi Lea, on {interview time}. {unknown}",
    );
  });

  it("opens the sender's mail with the address, subject and message", () => {
    expect(mailtoLink("lea@example.com", "Hi & bye", "Line 1\nLine 2")).toBe("mailto:lea@example.com?subject=Hi%20%26%20bye&body=Line%201%0ALine%202");
    expect(mailtoLink("a?cc=x@y.z", "s", "b")).toBe("mailto:a%3Fcc%3Dx@y.z?subject=s&body=b");
  });
});

describe("public round notice and form link", () => {
  const spring = { name: "Spring 2027", opensOn: new Date("2027-02-01T00:00:00Z"), closesOn: new Date("2027-03-01T00:00:00Z") };

  it("names the open round and its last day, and nothing when none is open", () => {
    expect(openRoundNotice([spring], new Date("2027-02-10T10:00:00Z"))).toBe("Spring 2027 is open. Apply by 1 Mar.");
    expect(openRoundNotice([spring], new Date("2027-03-01T20:00:00Z"))).toBe("Spring 2027 is open. Apply by 1 Mar.");
    expect(openRoundNotice([spring], new Date("2027-03-02T10:00:00Z"))).toBe("");
    expect(openRoundNotice([spring], new Date("2027-01-31T10:00:00Z"))).toBe("");
  });

  it("takes only AIESEC Forms share links", () => {
    expect(formSlug("https://forms.aieseclb.org/f/apply-2027")).toBe("apply-2027");
    expect(formSlug(" https://forms.aieseclb.org/f/apply/ ")).toBe("apply");
    expect(formSlug("https://forms.aieseclb.org.evil.com/f/apply")).toBeNull();
    expect(formSlug("http://forms.aieseclb.org/f/apply")).toBeNull();
    expect(formSlug("https://forms.aieseclb.org/f/Apply")).toBeNull();
    expect(formSlug("https://forms.aieseclb.org/embed/apply")).toBeNull();
  });
});
