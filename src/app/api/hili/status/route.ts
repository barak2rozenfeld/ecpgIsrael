import { NextResponse } from "next/server";
import { requireHiliUser } from "@/lib/hili-access";
import { getAccountHiliUsage, getHiliProviderState } from "@/lib/hili";

export async function GET() {
  const auth = await requireHiliUser();
  if (auth.error) return auth.error;

  const usage = await getAccountHiliUsage(auth.user.id).catch(() => null);
  const provider = await getHiliProviderState();
  return NextResponse.json({
    configured: provider.configured,
    available: provider.available,
    reason: provider.reason,
    usage,
  });
}
