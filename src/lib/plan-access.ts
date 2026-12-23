import { isAdminEmail } from "@/lib/paid-access";
import { getAccountBilling } from "@/lib/paddle-portal";
import { getUser } from "@/lib/supabase/user";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";

export type AppPlan = "basic" | "guide" | "admin" | "none";

export type PlanFeatures = {
  plan: AppPlan;
  isAdmin: boolean;
  canSaveHistory: boolean;
  canUseSavedKindergartens: boolean;
  canContinueLastVisit: boolean;
  canBrandReport: boolean;
  brandLogo: string | null;
};

const BASIC_PRICE_IDS = new Set([
  "pri_01mafmrqrje4dhx9kxegaf3tg4",
  "pri_01maftwc86d5avy27xdtt8bptv",
]);

const GUIDE_PRICE_IDS = new Set([
  "pri_01mafmrr0qxc6rw4385rta9pac",
  "pri_01maftwcr6dta4t4whsy6ajtr1",
]);

function featuresFor(plan: AppPlan, isAdmin: boolean, brandLogo: string | null): PlanFeatures {
  const professional = plan === "guide" || plan === "admin";
  return {
    plan,
    isAdmin,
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

  const billing = await getAccountBilling();
  const priceId = billing?.subscription?.price_id ?? "";
  if (GUIDE_PRICE_IDS.has(priceId)) return featuresFor("guide", false, brandLogo);
  if (BASIC_PRICE_IDS.has(priceId) || billing?.hasPaidAccess) {
    return featuresFor("basic", false, null);
  }
  return featuresFor("none", false, null);
}
