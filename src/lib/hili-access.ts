import { NextResponse } from "next/server";
import { getPlanFeatures } from "@/lib/plan-access";
import { getUser } from "@/lib/supabase/user";
import {
  getAccountHiliUsage,
  getHiliProviderState,
  recentRequestCount,
  sessionAlreadyCounted,
  siteDraftsRemaining,
} from "@/lib/hili";
import type { User } from "@supabase/supabase-js";
import type { PlanFeatures } from "@/lib/plan-access";

export async function requireHiliUser(): Promise<
  | { error: NextResponse; user?: undefined; features?: undefined }
  | { error?: undefined; user: User; features: PlanFeatures }
> {
  const user = await getUser();
  if (!user) {
    return {
      error: NextResponse.json({ error: "יש להתחבר" }, { status: 401 }),
    };
  }

  const features = await getPlanFeatures();
  if (!features.canUseHili) {
    return {
      error: NextResponse.json(
        { error: "הילי הבוטית כלולה במסלול המקצועי ובמסלול הארגוני." },
        { status: 403 }
      ),
    };
  }

  return { user, features };
}

export async function assertHiliReady(userId: string) {
  const provider = await getHiliProviderState();
  if (!provider.available) {
    return NextResponse.json(
      {
        error:
          provider.reason === "provider_quota"
            ? "הילי לא זמינה כרגע בגלל מכסת הספק. אפשר למלא את הדוח בטופס הידני."
            : "הילי עדיין לא זמינה כרגע. אפשר למלא את הדוח בטופס הידני.",
      },
      { status: 503 }
    );
  }

  const recent = await recentRequestCount(userId);
  if (recent >= 30) {
    return NextResponse.json(
      { error: "נשלחו יותר מדי בקשות להילי. אפשר לנסות שוב בעוד כמה דקות." },
      { status: 429 }
    );
  }

  return null;
}

export async function assertAccountQuota(userId: string, sessionId: string) {
  const usage = await getAccountHiliUsage(userId);
  const already = await sessionAlreadyCounted(userId, sessionId);
  if (!already && usage.reportsRemaining <= 0) {
    return NextResponse.json(
      {
        error: `הגעת לתקרה החודשית של הילי: עד ${usage.reportsLimit} דוחות בחודש. הטופס הידני נשאר פתוח.`,
        usage,
      },
      { status: 429 }
    );
  }
  if (!already && (await siteDraftsRemaining()) <= 0) {
    return NextResponse.json(
      {
        error: "הגעת לתקרה החודשית של הילי באתר. הטופס הידני נשאר פתוח.",
        usage,
      },
      { status: 429 }
    );
  }
  return { usage, already };
}
