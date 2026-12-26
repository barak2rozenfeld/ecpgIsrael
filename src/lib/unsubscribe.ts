import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * A removal link that works without signing in. The signature is made from the
 * server key, so a link cannot be made for another account.
 */
function secret() {
  return process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
}

function sign(userId: string) {
  return createHmac("sha256", secret())
    .update(`unsubscribe:${userId}`)
    .digest("hex")
    .slice(0, 32);
}

export function unsubscribePath(userId: string) {
  if (!secret()) return "";
  return `/unsubscribe?u=${encodeURIComponent(userId)}&t=${sign(userId)}`;
}

export function isValidUnsubscribe(userId: string, token: string) {
  if (!secret() || !userId || token.length !== 32) return false;
  return timingSafeEqual(Buffer.from(sign(userId)), Buffer.from(token.padEnd(32).slice(0, 32)));
}
