import Pricing from "@/components/Pricing";
import { userPaidAccess } from "@/lib/paid-access";
import { getPlanFeatures } from "@/lib/plan-access";
import { getUser } from "@/lib/supabase/user";

export default async function PricingSection() {
  const user = await getUser();
  let plan: Awaited<ReturnType<typeof getPlanFeatures>>["plan"] = "none";
  let billingUnknown = false;
  if (user) {
    try {
      plan = (await getPlanFeatures()).plan;
      if (plan === "none") {
        // Paddle itself is asked, so a payment that was not reported yet, or a
        // failed lookup, never leads to a second purchase.
        const access = await userPaidAccess();
        if (access === "paid") plan = (await getPlanFeatures()).plan;
        billingUnknown = access !== "none" && plan === "none";
      }
    } catch (error) {
      console.error("Pricing plan lookup failed", (error as Error).message);
      billingUnknown = plan === "none";
    }
  }

  return (
    <Pricing
      customerEmail={user?.email ?? undefined}
      signedInPlan={plan}
      billingUnknown={billingUnknown}
    />
  );
}
