export const CONTACT_EMAIL = "platforms@aieseclb.org";

// AIESEC Forms, where the application form lives. Only its forms can be shown on the apply page.
export const FORMS_ORIGIN = "https://forms.aieseclb.org";
const FORM_LINK = /^https:\/\/forms\.aieseclb\.org\/f\/([a-z0-9][a-z0-9-]{1,58}[a-z0-9])\/?$/;

// The form's short name from its share link, or null when it isn't an AIESEC Forms link.
export function formSlug(link: string): string | null {
  return FORM_LINK.exec(link.trim())?.[1] ?? null;
}
