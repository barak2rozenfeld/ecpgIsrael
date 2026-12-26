import { NextResponse } from "next/server";
import { hasLegalApproval } from "@/lib/legal-consent";
import { getPlanFeatures } from "@/lib/plan-access";
import { getUser } from "@/lib/supabase/user";

export async function GET() {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "יש להתחבר" }, { status: 401 });
  }
  const features = await getPlanFeatures();
  return NextResponse.json({
    ...features,
    canUseHili: features.canUseHili && (await hasLegalApproval(user.id)),
  });
}
