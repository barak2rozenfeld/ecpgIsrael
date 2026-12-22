import { isSandbox } from "@/lib/paddle";

const CACHE_MS = 5 * 60 * 1000;

let cached: { at: number; cidrs: string[] } | null = null;

function ipsUrl() {
  return isSandbox
    ? "https://sandbox-api.paddle.com/ips"
    : "https://api.paddle.com/ips";
}

function ipv4ToInt(ip: string) {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d+$/.test(part)) return null;
    const octet = Number(part);
    if (octet < 0 || octet > 255) return null;
    value = (value << 8) + octet;
  }
  return value >>> 0;
}

function cidrContains(cidr: string, ip: string) {
  const [base, bitsRaw] = cidr.split("/");
  const bits = Number(bitsRaw);
  const ipInt = ipv4ToInt(ip);
  const baseInt = ipv4ToInt(base);
  if (ipInt === null || baseInt === null || !Number.isInteger(bits)) {
    return false;
  }
  if (bits < 0 || bits > 32) return false;
  if (bits === 0) return true;
  const mask = bits === 32 ? 0xffffffff : (~0 << (32 - bits)) >>> 0;
  return (ipInt & mask) === (baseInt & mask);
}

export function requestIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() ?? "";
  }
  return (
    request.headers.get("x-real-ip") ??
    request.headers.get("x-vercel-forwarded-for") ??
    ""
  );
}

export async function paddleWebhookCidrs() {
  if (cached && Date.now() - cached.at < CACHE_MS) {
    return cached.cidrs;
  }

  const response = await fetch(ipsUrl(), {
    headers: { Accept: "application/json" },
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error("Could not load Paddle webhook IPs");
  }

  const json = (await response.json()) as {
    data?: { ipv4_cidrs?: string[] };
  };
  const cidrs = json.data?.ipv4_cidrs ?? [];
  if (cidrs.length === 0) {
    throw new Error("Paddle webhook IP list is empty");
  }

  cached = { at: Date.now(), cidrs };
  return cidrs;
}

export async function isPaddleWebhookSource(request: Request) {
  const ip = requestIp(request);
  if (!ip) return false;
  const cidrs = await paddleWebhookCidrs();
  return cidrs.some((cidr) => cidrContains(cidr, ip));
}
