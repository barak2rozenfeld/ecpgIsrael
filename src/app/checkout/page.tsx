import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import Background from "@/components/Background";
import CheckoutPanel from "@/components/CheckoutPanel";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import SandboxBanner from "@/components/SandboxBanner";
import { legalApproval } from "@/lib/legal-consent";
import { userPaidAccess, type PaidAccess } from "@/lib/paid-access";
import { getSignedInPaddleCustomerId } from "@/lib/paddle-portal";
import { buyablePlan } from "@/lib/plan-choice";
import { getPlanFeatures } from "@/lib/plan-access";
import { getUser } from "@/lib/supabase/user";

export const metadata: Metadata = {
  title: "סיכום לפני תשלום",
  robots: { index: false, follow: false },
};

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string }>;
}) {
  const plan = buyablePlan((await searchParams).plan);
  if (!plan) redirect("/prices");
  const user = await getUser();
  if (!user?.email) redirect(`/signup?plan=${plan.id}`);

  // Someone with a subscription changes it in the account, and never buys a second one.
  let access: PaidAccess;
  let paddleCustomerId: string | null = null;
  try {
    access = (await getPlanFeatures()).plan !== "none" ? "paid" : await userPaidAccess();
    if (access === "none") paddleCustomerId = await getSignedInPaddleCustomerId();
  } catch (error) {
    console.error("Checkout subscription check failed:", (error as Error).message);
    access = "unknown";
  }
  if (access === "paid") redirect("/home#subscription");

  return (
    <>
      <Background />
      <Navbar />
      <SandboxBanner />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-xl flex-1 px-5 py-12">
        {access === "unknown" ? (
          <div className="rounded-[2rem] border border-amber-500 bg-amber-50 p-8 text-center">
            <h1 className="text-2xl font-extrabold text-slate-900">לא הצלחנו לבדוק את המנוי</h1>
            <p role="status" className="mt-3 leading-7 text-amber-950">
              הקופה סגורה לזמן קצר. אם כבר שולם, אין צורך לשלם שוב. אפשר לנסות בעוד כמה דקות.
            </p>
            <Link
              href={`/checkout?plan=${plan.id}`}
              className="mt-6 inline-flex rounded-full gradient-bg px-6 py-3 text-base font-bold text-white"
            >
              לנסות שוב
            </Link>
          </div>
        ) : (
          <CheckoutPanel
            plan={plan.id}
            planName={plan.name}
            price={plan.price}
            email={user.email}
            needsApproval={(await legalApproval(user.id)) !== "yes"}
            paddleCustomerId={paddleCustomerId ?? undefined}
          />
        )}
      </main>
      <Footer />
    </>
  );
}
