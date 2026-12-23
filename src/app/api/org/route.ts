import { NextResponse } from "next/server";
import { getOrgDashboard } from "@/lib/org";
import { getUser } from "@/lib/supabase/user";

export async function GET() {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "יש להתחבר" }, { status: 401 });
  }
  const dashboard = await getOrgDashboard();
  if (!dashboard) {
    return NextResponse.json({ error: "אין שיוך לארגון" }, { status: 404 });
  }
  return NextResponse.json(dashboard);
}
