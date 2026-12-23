import { isAdminEmail } from "@/lib/paid-access";
import { getOrgMembership } from "@/lib/org";
import { isBasicPriceId, isGuidePriceId } from "@/lib/paddle-access";
import { getAccountBilling } from "@/lib/paddle-portal";
import { getUser } from "@/lib/supabase/user";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";

export type AppPlan = "basic" | "guide" | "org" | "admin" | "none";

export type PlanFeatures = {
  plan: AppPlan;
  isAdmin: boolean;
  isOrgAdmin: boolean;
  orgName: string | null;
  canSaveHistory: boolean;
  canUseSavedKindergartens: boolean;
  canContinueLastVisit: boolean;
  canBrandReport: boolean;
  brandLogo: string | null;
};

function featuresFor(
  plan: AppPlan,
  isAdmin: boolean,
  brandLogo: string | null,
  extras?: { isOrgAdmin?: boolean; orgName?: string | null }
): PlanFeatures {
  const professional = plan === "guide" || plan === "org" || plan === "admin";
  return {
    plan,
    isAdmin,
    isOrgAdmin: Boolean(extras?.isOrgAdmin),
    orgName: extras?.orgName ?? null,
    canSaveHistory: professional,
    canUseSavedKindergartens: professional,
    canContinueLastVisit: professional,
    canBrandReport: professional,
    brandLogo: professional ? brandLogo : null,
  };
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

  if (isAdmin) return featuresFor("admin", true, brandLogo);

  const membership = await getOrgMembership();
  if (membership) {
    return featuresFor("org", false, brandLogo, {
      isOrgAdmin: membership.role === "admin",
      orgName: membership.orgName,
    });
  }

  const billing = await getAccountBilling();
  const priceId = billing?.subscription?.price_id ?? "";
  if (billing?.hasPaidAccess && isGuidePriceId(priceId)) {
    return featuresFor("guide", false, brandLogo);
  }
  if (billing?.hasPaidAccess && isBasicPriceId(priceId)) {
    return featuresFor("basic", false, null);
  }
  return featuresFor("none", false, null);
}
