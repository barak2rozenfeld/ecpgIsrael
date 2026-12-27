import type { Metadata } from "next";
import { Suspense } from "react";
import Background from "@/components/Background";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import PayCheckout from "@/components/PayCheckout";
import { legalApproval } from "@/lib/legal-consent";
import { getSignedInPaddleCustomerId } from "@/lib/paddle-portal";
import { getPaddleInstance } from "@/lib/paddle-server";
import { getUser } from "@/lib/supabase/user";

export const metadata: Metadata = {
  title: "תשלום",
  robots: { index: false, follow: false },
};

/**
 * The terms are not asked again for a subscription that already exists (for
 * example a new card), for a payment that was started inside an account, or by
 * someone whose approval is on record.
 */
async function needsApproval(transactionId: string | undefined) {
  const user = await getUser();
  if (user && (await legalApproval(user.id)) === "yes") return false;
  if (!transactionId || !/^txn_[a-z0-9]+$/i.test(transactionId)) return true;
  try {
    const transaction = await getPaddleInstance().transactions.get(transactionId);
    if (transaction.origin.startsWith("subscription")) return false;
    // The buyer's browser can write this value, so the approval itself is checked.
    const owner = (transaction.customData as { user_id?: unknown } | null)?.user_id;
    return !(typeof owner === "string" && (await legalApproval(owner)) === "yes");
  } catch {
    return true;
  }
}

export default async function PayPage({
  searchParams,
}: {
  searchParams: Promise<{ _ptxn?: string }>;
}) {
  const paddleCustomerId = await getSignedInPaddleCustomerId();
  const askApproval = await needsApproval((await searchParams)._ptxn);

  return (
    <>
      <Background />
      <Navbar />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-3xl flex-1 px-5 py-16">
        <Suspense fallback={<p className="text-center text-slate-700">פתיחת הקופה…</p>}>
          <PayCheckout paddleCustomerId={paddleCustomerId ?? undefined} askApproval={askApproval} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
