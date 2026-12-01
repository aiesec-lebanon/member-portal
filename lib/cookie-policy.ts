// Cookies behind the banner and the privacy page (M2 Annex I). Change both together.
// A new version shows the banner again to everyone who already chose.
export const COOKIE_POLICY_VERSION = "2026-12-01";
export const CONSENT_COOKIE = "ail_cookie_consent";
export const CONSENT_MAX_AGE_SECONDS = 15552000; // about 6 months

export const COOKIES = [
  { name: CONSENT_COOKIE, purpose: "Remembers your cookie choice", lifetime: "6 months", category: "Strictly necessary" },
];

export const PRIVACY_CONTACT_EMAIL = "platforms@aieseclb.org";
