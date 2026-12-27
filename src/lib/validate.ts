/**
 * A practical email check, not a full RFC 5322 parser: one `@`, something on
 * each side, and a dot in the domain. Good enough to catch a typo before the
 * request goes to the server, without rejecting a real, unusual address.
 */
// Brackets, commas and quotes are refused: "a<name@x.com>" would reach name@x.com.
const EMAIL_PATTERN = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]+$/;

export function isValidEmail(raw: string): boolean {
  const email = raw.trim();
  return email.length <= 254 && EMAIL_PATTERN.test(email);
}

/** Empty string when the email is fine, otherwise a Hebrew message to show. */
export function emailIssue(raw: string): string {
  const email = raw.trim();
  if (!email) return "נא למלא אימייל";
  if (!isValidEmail(email)) return "כתובת האימייל לא תקינה. יש לבדוק שיש בה @ ושם מתחם, לדוגמה name@example.com";
  return "";
}

/** A drawn signature is never large; a limit this low only blocks abuse. */
const MAX_SIGNATURE_BASE64_LENGTH = 300_000;

/**
 * Pulls the base64 payload out of a `data:image/png;base64,...` URL, the only
 * shape the signature pad ever sends. Anything else, or anything too big to
 * be a real signature, is rejected before it reaches the database.
 */
export function extractSignaturePng(dataUrl: unknown): string | null {
  if (typeof dataUrl !== "string") return null;
  const match = /^data:image\/png;base64,([a-zA-Z0-9+/]+=*)$/.exec(dataUrl.trim());
  if (!match) return null;
  const base64 = match[1];
  if (base64.length === 0 || base64.length > MAX_SIGNATURE_BASE64_LENGTH) return null;
  return base64;
}
