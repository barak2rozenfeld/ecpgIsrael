import type { Metadata } from "next";
import Link from "next/link";
import Background from "@/components/Background";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import SandboxBanner from "@/components/SandboxBanner";
import { confirmedPayment } from "@/lib/checkout-email";
import { site } from "@/lib/site";
import { getUser } from "@/lib/supabase/user";

export const metadata: Metadata = {
  title: "המשך אחרי תשלום",
  robots: { index: false, follow: false },
};

export default async function WelcomePage({
  searchParams,
}: {
  searchParams: Promise<{ paid?: string; _ptxn?: string }>;
}) {
  const params = await searchParams;
  // A finished transaction is enough. The older links also carried paid=1.
  const payment = await confirmedPayment(params._ptxn);
  const user = await getUser();

  return (
    <>
      <Background />
      <Navbar />
      <SandboxBanner />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-3xl flex-1 px-5 py-16">
        <div className="rounded-[2rem] border border-white/80 bg-white/85 p-8 text-center shadow-xl shadow-violet-900/5">
          <h1 className="text-3xl font-extrabold text-slate-900">
            {payment ? "התשלום התקבל" : "המשך להרשמה או להתחברות"}
          </h1>
          {payment ? (
            <div className="mt-4 space-y-3 text-slate-700">
              <p>
                עכשיו אפשר להירשם עם אותו אימייל שבו שולם
                {payment.maskedEmail ? (
                  <>
                    {": "}
                    <span dir="ltr" className="font-semibold text-slate-900">
                      {payment.maskedEmail}
                    </span>
                  </>
                ) : null}
                . החשבון נפתח עם האימייל הזה, גם אם הוקלד בקופה אימייל אחר מזה של מי שמשלם.
              </p>
              {user ? (
                <p role="status" className="rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950">
                  כרגע מחובר חשבון אחר
                  {user.email ? (
                    <>
                      {", "}
                      <span dir="ltr">{user.email}</span>
                    </>
                  ) : null}
                  . כדי להיכנס לחשבון של התשלום צריך לצאת, ואז להירשם או להתחבר עם האימייל שבו שולם.
                </p>
              ) : null}
              <p className="text-sm">
                אם ההרשמה לא נפתחת, אפשר לכתוב ל־{" "}
                <a
                  href={`mailto:${site.email}?subject=${encodeURIComponent("עזרה אחרי תשלום, דוח הדרכה")}`}
                  className="font-semibold text-violet-800 underline-offset-2 hover:underline"
                  dir="ltr"
                >
                  {site.email}
                </a>
                {" "}ולציין את האימייל שבו שולם.
              </p>
            </div>
          ) : (
            <p className="mt-4 text-slate-700">
              אם התשלום הושלם, אפשר להירשם עם אותו אימייל שבו שולם. אם יש הזמנה לארגון, אפשר להירשם עם האימייל שהוזמן. בלי תשלום ובלי הזמנה אי אפשר לפתוח חשבון.
            </p>
          )}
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
