/**
 * Protection headers for every response. Used by next.config.ts.
 *
 * Next.js and Paddle.js rely on inline scripts and styles, so those are allowed.
 * Outside scripts, frames, and connections are limited to the services the site
 * uses: Paddle for payment and Supabase for accounts and reports.
 */
function supabaseSources() {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!raw) return [];
  try {
    const { host } = new URL(raw);
    return [`https://${host}`, `wss://${host}`];
  } catch {
    return [];
  }
}

export function securityHeaders() {
  const isDev = process.env.NODE_ENV === "development";
  const supabase = supabaseSources();
  const paddle = "https://*.paddle.com";
  // Paddle Retain loads from ProfitWell when a paying customer is recognised.
  const retain = "https://*.profitwell.com";

  const policy = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline' ${paddle} ${retain}${isDev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' 'unsafe-inline' ${paddle}`,
    `img-src 'self' data: blob: ${[...supabase, paddle, retain].join(" ")}`,
    "font-src 'self' data:",
    "media-src 'self' blob:",
    "worker-src 'self' blob:",
    `connect-src 'self' ${[...supabase, paddle, retain].join(" ")}`,
    `frame-src 'self' ${paddle}`,
    "object-src 'none'",
    "base-uri 'self'",
    `form-action 'self' ${paddle}`,
    "frame-ancestors 'none'",
    ...(process.env.VERCEL ? ["upgrade-insecure-requests"] : []),
  ].join("; ");

  return [
    { key: "Content-Security-Policy", value: policy },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), geolocation=(), usb=(), browsing-topics=(), microphone=(self)",
    },
  ];
}
