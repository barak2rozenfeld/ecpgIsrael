export const HTML_REVALIDATE =
  "public, max-age=0, no-cache, no-store, must-revalidate";

export const HTML_PRIVATE =
  "private, no-cache, no-store, max-age=0, must-revalidate";

export const API_NO_STORE = "private, no-store";

export const STATIC_REVALIDATE = "public, max-age=0, must-revalidate";

const PRIVATE_PREFIXES = [
  "/home",
  "/report",
  "/history",
  "/account",
  "/approve",
  "/org",
  "/manage",
  "/login",
  "/reset-password",
  "/pay",
  "/welcome",
  "/auth",
  "/api",
];

export function isPrivatePath(pathname: string) {
  if (pathname === "/" || pathname === "/prices") return true;
  return PRIVATE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function hasAuthCookie(cookieNames: string[]) {
  return cookieNames.some(
    (name) => name.startsWith("sb-") || name.includes("auth-token")
  );
}
