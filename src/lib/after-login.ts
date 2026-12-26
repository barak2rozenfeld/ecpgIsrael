/** Where a signed-in user lands when no other destination was requested. */
export const AFTER_LOGIN_PATH = "/home";

const LOCAL_ORIGIN = "https://same-origin.invalid";

/**
 * Allow only same-origin relative paths after login or auth callback.
 *
 * Browsers drop tabs and line breaks from addresses, so "/\t/other.site" would
 * leave this site. The value is resolved the way a browser resolves it, and is
 * used only when it stays on this origin.
 */
export function safeNextPath(next: string | null | undefined) {
  if (!next || !next.startsWith("/")) return AFTER_LOGIN_PATH;
  if (/[\u0000-\u001f\u007f\\]/.test(next)) return AFTER_LOGIN_PATH;
  if (next.startsWith("//") || next.includes("://") || next.includes("@")) {
    return AFTER_LOGIN_PATH;
  }
  const url = new URL(next, LOCAL_ORIGIN);
  if (url.origin !== LOCAL_ORIGIN || url.pathname.startsWith("//")) {
    return AFTER_LOGIN_PATH;
  }
  return `${url.pathname}${url.search}${url.hash}`;
}
