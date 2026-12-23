import { NextResponse } from "next/server";
import { getPlanFeatures } from "@/lib/plan-access";
import { getUser } from "@/lib/supabase/user";

export async function GET() {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "יש להתחבר" }, { status: 401 });
  }
  return NextResponse.json(await getPlanFeatures());
}
