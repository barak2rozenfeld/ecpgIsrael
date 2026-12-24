import { isAdminEmail } from "@/lib/paid-access";
import { getOrgMembership } from "@/lib/org";
import { isBasicPriceId, isGuidePriceId } from "@/lib/paddle-access";
import { getAccountBilling } from "@/lib/paddle-portal";
import { getUser } from "@/lib/supabase/user";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export type AppPlan = "basic" | "guide" | "org" | "admin" | "none";

export type PlanFeatures = {
  plan: AppPlan;
  isAdmin: boolean;
  isOrgAdmin: boolean;
  orgName: string | null;
  canSaveHistory: boolean;
  canAccessHistory: boolean;
  canUseSavedKindergartens: boolean;
  canContinueLastVisit: boolean;
  canBrandReport: boolean;
  canUseHili: boolean;
  brandLogo: string | null;
};

function featuresFor(
  plan: AppPlan,
  isAdmin: boolean,
  brandLogo: string | null,
  extras?: {
    isOrgAdmin?: boolean;
    orgName?: string | null;
    hasSavedReports?: boolean;
  }
): PlanFeatures {
  const professional = plan === "guide" || plan === "org" || plan === "admin";
  return {
    plan,
    isAdmin,
    isOrgAdmin: Boolean(extras?.isOrgAdmin),
    orgName: extras?.orgName ?? null,
    canSaveHistory: professional,
    canAccessHistory: professional || Boolean(extras?.hasSavedReports),
    canUseSavedKindergartens: professional,
    canContinueLastVisit: professional,
    canBrandReport: professional,
    canUseHili: professional,
    brandLogo: professional ? brandLogo : null,
  };
}

async function userHasSavedReports(userId: string) {
  if (!isSupabaseConfigured) return false;
  const supabase = await createClient();
  const { count } = await supabase
    .from("reports")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);
  return (count ?? 0) > 0;
}

export async function getPlanFeatures(): Promise<PlanFeatures> {
  const user = await getUser();
  if (!user?.email) return featuresFor("none", false, null);

  const isAdmin = isAdminEmail(user.email);
  let brandLogo: string | null = null;

  if (isAdminConfigured()) {
    const admin = createAdminClient();
    const { data } = await admin
      .from("profiles")
      .select("brand_logo")
      .eq("id", user.id)
      .maybeSingle();
    brandLogo = (data?.brand_logo as string | null) ?? null;
  }

  const hasSavedReports = await userHasSavedReports(user.id);

  if (isAdmin) {
    return featuresFor("admin", true, brandLogo, { hasSavedReports });
  }

  const membership = await getOrgMembership();
  if (membership) {
    return featuresFor("org", false, brandLogo, {
      isOrgAdmin: membership.role === "admin",
      orgName: membership.orgName,
      hasSavedReports,
    });
  }

  const billing = await getAccountBilling();
  const priceId = billing?.subscription?.price_id ?? "";
  if (billing?.hasPaidAccess && isGuidePriceId(priceId)) {
    return featuresFor("guide", false, brandLogo, { hasSavedReports });
  }
  if (billing?.hasPaidAccess && isBasicPriceId(priceId)) {
    return featuresFor("basic", false, null, { hasSavedReports });
  }
  return featuresFor("none", false, null, { hasSavedReports });
}
