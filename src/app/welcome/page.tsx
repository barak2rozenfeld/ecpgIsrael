import type { Metadata } from "next";
import Link from "next/link";
import Background from "@/components/Background";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import SandboxBanner from "@/components/SandboxBanner";
import { getPaddleInstance } from "@/lib/paddle-server";
import { isPaddleConfigured } from "@/lib/paddle";

export const metadata: Metadata = { title: "המשך אחרי תשלום" };

async function paymentConfirmed(transactionId: string | undefined) {
  if (!transactionId || !/^txn_[a-z0-9]+$/i.test(transactionId)) return false;
  if (!isPaddleConfigured) return false;
  try {
    const paddle = getPaddleInstance();
    const transaction = await paddle.transactions.get(transactionId);
    return ["completed", "paid", "billed"].includes(transaction.status);
  } catch {
    return false;
  }
}

export default async function WelcomePage({
  searchParams,
}: {
  searchParams: Promise<{ paid?: string; _ptxn?: string }>;
}) {
  const params = await searchParams;
  const paid = params.paid === "1" && (await paymentConfirmed(params._ptxn));

  return (
    <>
      <Background />
      <Navbar />
      <SandboxBanner />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-3xl flex-1 px-5 py-16">
        <div className="rounded-[2rem] border border-white/80 bg-white/85 p-8 text-center shadow-xl shadow-violet-900/5">
          <h1 className="text-3xl font-extrabold text-slate-900">
            {paid ? "התשלום התקבל" : "המשך להרשמה או להתחברות"}
          </h1>
          <p className="mt-4 text-slate-700">
            {paid
              ? "עכשיו אפשר להירשם עם אותו אימייל שבו שולם. אם כבר יש חשבון, אפשר להתחבר ולהיכנס לאזור שלי."
              : "אם התשלום הושלם, אפשר להירשם עם אותו אימייל שבו שולם. אם יש הזמנה לארגון, אפשר להירשם עם האימייל שהוזמן. בלי תשלום ובלי הזמנה אי אפשר לפתוח חשבון."}
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/signup"
              className="inline-flex rounded-full gradient-bg px-6 py-3.5 text-base font-bold text-white shadow-lg shadow-violet-500/30"
            >
              להרשמה
            </Link>
            <Link
              href="/login"
              className="inline-flex rounded-full border border-violet-200 bg-white px-6 py-3.5 text-base font-semibold text-violet-800"
            >
              כבר יש לי חשבון
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
