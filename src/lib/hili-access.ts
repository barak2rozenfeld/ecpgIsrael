import { NextResponse } from "next/server";
import { getPlanFeatures } from "@/lib/plan-access";
import { getUser } from "@/lib/supabase/user";
import {
  claimHiliRequest,
  getAccountHiliUsage,
  getHiliProviderState,
  hiliAccountReportLimit,
  type HiliLimit,
} from "@/lib/hili";
import { legalApproval } from "@/lib/legal-consent";
import { withinRateLimit } from "@/lib/rate-limit";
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
        { error: "הילי כלולה במסלול המקצועי ובמסלול הארגוני." },
        { status: 403 }
      ),
    };
  }

  // Hili sends the text to another company, so the terms come first.
  const approval = await legalApproval(user.id);
  if (approval === "unknown") {
    return {
      error: NextResponse.json(
        { error: "הילי לא זמינה כרגע. אפשר לנסות שוב בעוד רגע, או למלא בטופס הידני." },
        { status: 503 }
      ),
    };
  }
  if (approval === "no") {
    return {
      error: NextResponse.json(
        { error: "לפני השימוש בהילי צריך לאשר את תנאי השימוש ואת מדיניות הפרטיות באזור שלי." },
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

  // Counted in one database step, so parallel requests cannot pass the limit.
  const allowed = await withinRateLimit({
    scope: "hili",
    id: userId,
    windowSeconds: 600,
    max: 30,
  });
  if (!allowed) {
    return NextResponse.json(
      { error: "נשלחו יותר מדי בקשות להילי. אפשר לנסות שוב בעוד כמה דקות." },
      { status: 429 }
    );
  }

  return null;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The report a request is about, used for counting the monthly allowance. */
export function hiliReportKey(docId: unknown, sessionId: string) {
  return typeof docId === "string" && UUID_RE.test(docId) ? docId.toLowerCase() : sessionId;
}

/** What the user sees when a monthly limit was reached. */
export async function hiliLimitResponse(userId: string, limit: HiliLimit) {
  const text: Record<HiliLimit, string> = {
    account_limit: `הגעת לתקרה החודשית של הילי: עד ${hiliAccountReportLimit()} דוחות בחודש. הטופס הידני נשאר פתוח.`,
    site_limit: "הגעת לתקרה החודשית של הילי באתר. הטופס הידני נשאר פתוח.",
    message_limit: "הגעת לתקרת ההודעות החודשית של הילי. הטופס הידני נשאר פתוח.",
    audio_limit: "הגעת לתקרת דקות ההקלטה החודשית. הטופס הידני נשאר פתוח.",
  };
  return NextResponse.json(
    { error: text[limit], usage: await getAccountHiliUsage(userId).catch(() => null) },
    { status: 429 }
  );
}

/** Reserve the request. Returns its id, or the answer that stops it. */
export async function claimHili(
  request: Parameters<typeof claimHiliRequest>[0]
): Promise<string | NextResponse> {
  try {
    const claim = await claimHiliRequest(request);
    return claim.limit ? hiliLimitResponse(request.userId, claim.limit) : claim.eventId;
  } catch (error) {
    console.error("Hili allowance check failed", (error as Error).message);
    return NextResponse.json(
      { error: "הילי לא זמינה כרגע. אפשר לנסות שוב בעוד רגע, או למלא בטופס הידני." },
      { status: 503 }
    );
  }
}
