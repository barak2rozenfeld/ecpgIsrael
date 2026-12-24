import { NextResponse } from "next/server";
import { getAdminUser } from "@/lib/admin";
import { getSiteHiliUsage } from "@/lib/hili";

export async function GET() {
  const adminUser = await getAdminUser();
  if (!adminUser) {
    return NextResponse.json({ error: "אין הרשאה" }, { status: 403 });
  }
  return NextResponse.json(await getSiteHiliUsage());
}
