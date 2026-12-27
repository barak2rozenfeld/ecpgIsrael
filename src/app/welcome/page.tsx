import type { Metadata } from "next";
import Link from "next/link";
import ActivateSubscription from "@/components/ActivateSubscription";
import Background from "@/components/Background";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import SandboxBanner from "@/components/SandboxBanner";
import { confirmedPayment } from "@/lib/checkout-email";
import { site } from "@/lib/site";
import { getUser } from "@/lib/supabase/user";

export const metadata: Metadata = {
  title: "אחרי התשלום",
  robots: { index: false, follow: false },
};

const primaryCls =
  "inline-flex rounded-full gradient-bg px-6 py-3.5 text-base font-bold text-white shadow-lg shadow-violet-500/30";
const secondaryCls =
  "inline-flex rounded-full border border-violet-200 bg-white px-6 py-3.5 text-base font-semibold text-violet-800";

export default async function WelcomePage({
  searchParams,
}: {
  searchParams: Promise<{ paid?: string; _ptxn?: string }>;
}) {
  const params = await searchParams;
  const transactionId = /^txn_[a-z0-9]+$/i.test(params._ptxn ?? "") ? params._ptxn! : null;
  const user = await getUser();
  // A guest paid through a payment link. A signed-in buyer is checked by the page.
  const payment = user ? null : await confirmedPayment(transactionId ?? undefined);

  return (
    <>
      <Background />
      <Navbar />
      <SandboxBanner />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-3xl flex-1 px-5 py-16">
        <div className="rounded-[2rem] border border-white/80 bg-white/85 p-8 text-center shadow-xl shadow-violet-900/5">
          {user && (transactionId || params.paid) ? (
            <ActivateSubscription transactionId={transactionId} />
          ) : user ? (
            <>
              <h1 className="text-3xl font-extrabold text-slate-900">החשבון מחובר</h1>
              <div className="mt-8">
                <Link href="/home" className={primaryCls}>
                  לאזור שלי
                </Link>
              </div>
            </>
          ) : (
            <>
              <h1 className="text-3xl font-extrabold text-slate-900">
                {/* Only a payment that Paddle confirms is announced as received. */}
                {payment ? "התשלום התקבל" : "כניסה לחשבון"}
              </h1>
              <div className="mt-4 space-y-3 text-slate-700">
                <p>
                  {payment || params.paid
                    ? "כדי להיכנס צריך לקבל קוד לאימייל שבו שולם"
                    : "אפשר להיכנס עם קוד לאימייל או עם סיסמה"}
                  {payment?.maskedEmail ? (
                    <>
                      {": "}
                      <span dir="ltr" className="font-semibold text-slate-900">
                        {payment.maskedEmail}
                      </span>
                    </>
                  ) : null}
                  .{params.paid && !payment ? " אם שולם, אין צורך לשלם שוב." : ""}
                </p>
                <p className="text-sm">
                  משהו לא עובד? אפשר לכתוב ל־{" "}
                  <a
                    href={`mailto:${site.email}?subject=${encodeURIComponent("עזרה אחרי תשלום, דוח הדרכה")}`}
                    className="font-semibold text-violet-800 underline-offset-2 hover:underline"
                    dir="ltr"
                  >
                    {site.email}
                  </a>
                  {payment || params.paid ? " ולציין את האימייל שבו שולם." : "."}
                </p>
              </div>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Link href="/signup" className={primaryCls}>
                  להמשך עם קוד לאימייל
                </Link>
                <Link href="/login" className={secondaryCls}>
                  יש לי סיסמה
                </Link>
              </div>
            </>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
