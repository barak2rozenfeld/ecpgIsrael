/** Where a signed-in user lands when no other destination was requested. */
export const AFTER_LOGIN_PATH = "/home";

/** Allow only same-origin relative paths after login or auth callback. */
export function safeNextPath(next: string | null | undefined) {
  if (!next) return AFTER_LOGIN_PATH;
  if (!next.startsWith("/")) return AFTER_LOGIN_PATH;
  if (next.startsWith("//") || next.startsWith("/\\")) return AFTER_LOGIN_PATH;
  if (next.includes("://") || next.includes("\\") || next.includes("@")) {
    return AFTER_LOGIN_PATH;
  }
  return next;
}
