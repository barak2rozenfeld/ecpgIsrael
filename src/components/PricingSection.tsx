import { headers } from "next/headers";
import Pricing from "@/components/Pricing";
import { countryFromHeaders } from "@/lib/paddle-country";
import { getSignedInPaddleCustomerId } from "@/lib/paddle-portal";
import { getUser } from "@/lib/supabase/user";

export default async function PricingSection({
  showCoupon = true,
}: {
  showCoupon?: boolean;
}) {
  const countryCode = countryFromHeaders(await headers());
  const user = await getUser();
  const paddleCustomerId = user ? await getSignedInPaddleCustomerId() : null;

  return (
    <Pricing
      countryCode={countryCode}
      customerEmail={user?.email ?? undefined}
      paddleCustomerId={paddleCustomerId ?? undefined}
      showCoupon={showCoupon}
    />
  );
}
