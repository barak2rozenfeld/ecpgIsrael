import { createHash } from "node:crypto";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";

export function clientIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return request.headers.get("x-real-ip")?.trim() || forwarded || "unknown";
}

/**
 * Count one attempt and say whether it is still inside the limit. The key is
 * hashed, so no address or email is stored. A database failure never locks
 * people out, unless the caller asks for that where guessing is the risk.
 */
export async function withinRateLimit(options: {
  scope: string;
  id: string;
  windowSeconds: number;
  max: number;
  failClosed?: boolean;
}) {
  if (!isAdminConfigured()) return true;
  const digest = createHash("sha256").update(options.id).digest("hex").slice(0, 32);
  const { data, error } = await createAdminClient().rpc("hit_rate_limit", {
    p_key: `${options.scope}:${digest}`,
    p_window_seconds: options.windowSeconds,
    p_max: options.max,
  });
  if (error) {
    console.error("rate limit check failed", error.message);
    return !options.failClosed;
  }
  return data !== false;
}
