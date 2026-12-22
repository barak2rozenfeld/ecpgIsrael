const COUNTRY_CODE = /^[A-Z]{2}$/;

/**
 * Read a visitor country from request headers.
 * Returns undefined when the header is missing or not a real country code,
 * so Paddle.js can detect location from the visitor IP.
 * Never returns internal sentinels such as OTHERS or XX.
 */
export function countryFromHeaders(headerStore: Headers): string | undefined {
  const raw =
    headerStore.get("x-vercel-ip-country") ??
    headerStore.get("cf-ipcountry") ??
    headerStore.get("x-country-code");
  if (!raw) return undefined;

  const code = raw.trim().toUpperCase();
  if (!COUNTRY_CODE.test(code)) return undefined;
  if (code === "XX" || code === "T1" || code === "A1" || code === "A2") {
    return undefined;
  }
  return code;
}
