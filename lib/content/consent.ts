// What a member agrees to before their quote is shown. A new wording gets a new version; old ones stay listed.
export const CONSENT_VERSIONS = [
  {
    id: "2026-12",
    label: "December 2026 version",
    text: "I agree that AIESEC in Lebanon may show this quote on members.aieseclb.org with the name, role and committee written next to it. I can withdraw this at any time, and the quote will then be taken down.",
  },
] as const;

export function consentVersion(id: string | null | undefined) {
  return CONSENT_VERSIONS.find((v) => v.id === id) ?? null;
}
