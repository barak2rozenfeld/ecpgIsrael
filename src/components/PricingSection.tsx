import { headers } from "next/headers";
import Pricing from "@/components/Pricing";
import { countryFromHeaders } from "@/lib/paddle-country";
import { getSignedInPaddleCustomerId } from "@/lib/paddle-portal";
import { getPlanFeatures } from "@/lib/plan-access";
import { getUser } from "@/lib/supabase/user";

export default async function PricingSection({
  showCoupon = true,
}: {
  showCoupon?: boolean;
}) {
  const countryCode = countryFromHeaders(await headers());
  const user = await getUser();
  const paddleCustomerId = user ? await getSignedInPaddleCustomerId() : null;
  const plan = user ? (await getPlanFeatures()).plan : "none";

  return (
    <Pricing
      countryCode={countryCode}
      customerEmail={user?.email ?? undefined}
      paddleCustomerId={paddleCustomerId ?? undefined}
      signedInPlan={plan}
      showCoupon={showCoupon}
    />
  );
}
