import type { Metadata } from "next";
import Link from "next/link";
import Background from "@/components/Background";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import { getPlanFeatures } from "@/lib/plan-access";
import { getProfile, getUser } from "@/lib/supabase/user";

export const metadata: Metadata = {
  title: "האזור שלי",
  robots: { index: false, follow: false },
};

export default async function SignedInHomePage() {
  const user = await getUser();
  const profile = await getProfile();
  const features = await getPlanFeatures();
  const name = profile?.full_name?.trim();

  return (
    <>
      <Background />
      <Navbar />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-3xl flex-1 px-5 py-16">
        <div className="rounded-[2rem] border border-white/80 bg-white/85 p-8 shadow-xl shadow-violet-900/5">
          <h1 className="text-3xl font-extrabold text-slate-900">
            {name ? `שלום, ${name}` : "האזור שלי"}
          </h1>
          <p className="mt-3 text-slate-700">
            {features.canSaveHistory
              ? "אפשר למלא דוח חדש, או לפתוח דוחות שכבר נשמרו."
              : "אפשר למלא דוח הדרכה, להפיק PDF ולשתף בוואטסאפ."}
          </p>
          {user?.email ? (
            <p className="mt-2 text-sm text-slate-600" dir="ltr">
              {user.email}
            </p>
          ) : null}

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <Link
              href="/report"
              className="rounded-2xl border border-violet-200 bg-violet-50 px-5 py-6 transition-colors hover:bg-violet-100"
            >
              <h2 className="text-xl font-extrabold text-slate-900">מילוי דוח</h2>
              <p className="mt-2 text-sm text-slate-700">
                אפשר למלא את טופס ההדרכה, להפיק PDF ולשתף בוואטסאפ.
              </p>
            </Link>

            {features.canSaveHistory ? (
              <Link
                href="/history"
                className="rounded-2xl border border-violet-200 bg-white px-5 py-6 transition-colors hover:bg-violet-50"
              >
                <h2 className="text-xl font-extrabold text-slate-900">
                  דוחות היסטוריים
                </h2>
                <p className="mt-2 text-sm text-slate-700">
                  אפשר לצפות בדוחות שנשמרו, לפתוח דוח קודם או למחוק אותו.
                </p>
              </Link>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-5 py-6">
                <h2 className="text-xl font-extrabold text-slate-900">
                  דוחות היסטוריים
                </h2>
                <p className="mt-2 text-sm text-slate-700">
                  שמירה בענן וצפייה בהיסטוריה כלולות במסלול מקצועי.
                </p>
                <Link
                  href="/prices"
                  className="mt-4 inline-flex text-sm font-semibold text-violet-800 underline-offset-2 hover:underline"
                >
                  למעבר למסלול מקצועי
                </Link>
              </div>
            )}
          </div>

          <div className="mt-8">
            <Link
              href="/account"
              className="text-sm font-semibold text-violet-800 underline-offset-2 hover:underline"
            >
              לחשבון שלי
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
