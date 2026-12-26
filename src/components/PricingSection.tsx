import { headers } from "next/headers";
import Pricing from "@/components/Pricing";
import { countryFromHeaders } from "@/lib/paddle-country";
import { getSignedInPaddleCustomerId } from "@/lib/paddle-portal";
import { userPaidAccess } from "@/lib/paid-access";
import { getPlanFeatures } from "@/lib/plan-access";
import { getUser } from "@/lib/supabase/user";

export default async function PricingSection() {
  const countryCode = countryFromHeaders(await headers());
  const user = await getUser();
  let plan: Awaited<ReturnType<typeof getPlanFeatures>>["plan"] = "none";
  let paddleCustomerId: string | null = null;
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
      paddleCustomerId = await getSignedInPaddleCustomerId();
    } catch (error) {
      console.error("Pricing plan lookup failed", (error as Error).message);
      billingUnknown = plan === "none";
    }
  }

  return (
    <Pricing
      countryCode={countryCode}
      customerEmail={user?.email ?? undefined}
      paddleCustomerId={paddleCustomerId ?? undefined}
      signedInPlan={plan}
      billingUnknown={billingUnknown}
    />
  );
}
