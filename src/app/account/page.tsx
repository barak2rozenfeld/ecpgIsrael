import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import Background from "@/components/Background";
import CancelSubscriptionButton from "@/components/CancelSubscriptionButton";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import SandboxBanner from "@/components/SandboxBanner";
import { getAdminUser } from "@/lib/admin";
import { getAccountBilling } from "@/lib/paddle-portal";
import { getPlanFeatures } from "@/lib/plan-access";
import { getUser } from "@/lib/supabase/user";

export const metadata: Metadata = {
  title: "החשבון שלי",
  robots: { index: false, follow: false },
};

function planLabel(plan: string) {
  switch (plan) {
    case "basic":
      return "בסיסי";
    case "guide":
      return "מקצועי";
    case "admin":
      return "ניהול";
    default:
      return "אין מסלול";
  }
}

function statusLabel(status: string | undefined) {
  switch (status) {
    case "active":
      return "פעיל";
    case "trialing":
      return "בתקופת ניסיון";
    case "past_due":
      return "תשלום באיחור";
    case "paused":
      return "מושהה";
    case "canceled":
      return "בוטל";
    default:
      return "אין מנוי";
  }
}

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ portal?: string; need?: string; cancel?: string }>;
}) {
  const user = await getUser();
  if (!user) redirect("/login?next=/account");

  const billing = await getAccountBilling();
  const admin = await getAdminUser();
  const features = await getPlanFeatures();
  const params = await searchParams;
  const canOpenReport = Boolean(billing?.hasPaidAccess || admin);
  const canCancel =
    Boolean(billing?.subscription) &&
    billing?.subscription?.status !== "canceled" &&
    billing?.subscription?.scheduled_change_action !== "cancel";

  return (
    <>
      <Background />
      <Navbar />
      <SandboxBanner />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-3xl flex-1 px-5 py-16">
        <div className="rounded-[2rem] border border-white/80 bg-white/85 p-8 shadow-xl shadow-violet-900/5">
          <h1 className="text-3xl font-extrabold text-slate-900">החשבון שלי</h1>
          <p className="mt-3 text-slate-700">{billing?.email ?? user.email}</p>

          <dl className="mt-8 grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl bg-violet-50 px-4 py-3">
              <dt className="text-sm font-semibold text-violet-800">המסלול שלי</dt>
              <dd className="mt-1 text-lg font-bold text-slate-900">
                {planLabel(features.plan)}
              </dd>
            </div>
            <div className="rounded-2xl bg-violet-50 px-4 py-3">
              <dt className="text-sm font-semibold text-violet-800">סטטוס מנוי</dt>
              <dd className="mt-1 text-lg font-bold text-slate-900">
                {statusLabel(billing?.subscription?.status)}
              </dd>
            </div>
            <div className="rounded-2xl bg-violet-50 px-4 py-3">
              <dt className="text-sm font-semibold text-violet-800">גישה לדוח</dt>
              <dd className="mt-1 text-lg font-bold text-slate-900">
                {canOpenReport ? "פתוחה" : "סגורה"}
              </dd>
            </div>
          </dl>
          <p className="mt-4 text-sm text-slate-700">
            {features.plan === "basic"
              ? "במסלול הבסיסי אפשר למלא דוח, להפיק PDF ולשתף בוואטסאפ."
              : features.canSaveHistory
                ? "במסלול הזה אפשר גם לשמור דוחות, לראות היסטוריה, לבחור מעון שמור ולהוסיף לוגו."
                : "כדי ליצור דוח צריך מנוי פעיל."}
          </p>

          {params.need === "plan" && (
            <p role="alert" className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950">
              כדי ליצור דוח צריך מנוי פעיל. אם כבר שולם, כדאי לבדוק שהחשבון נפתח עם
              אותו אימייל. אם המנוי בוטל, אפשר לבחור מסלול מחדש.
            </p>
          )}

          {(params.cancel === "scheduled" ||
            billing?.subscription?.scheduled_change_action === "cancel") &&
            billing?.hasPaidAccess && (
              <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950">
                המנוי יבוטל בסוף התקופה הנוכחית. לא יתבצע חיוב נוסף, והגישה
                נשארת פתוחה עד שהסטטוס מתעדכן לביטול.
              </p>
            )}

          {billing?.subscription?.status === "past_due" && (
            <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950">
              התשלום באיחור. אפשר לעדכן אמצעי תשלום בפורטל הלקוחות כדי לשמור על הגישה.
            </p>
          )}

          {params.portal === "missing" && (
            <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 font-semibold text-rose-800">
              עדיין אין רשומת לקוח ב־Paddle לחשבון הזה. אפשר להשלים רכישה עם אותו אימייל.
            </p>
          )}

          {params.portal === "error" && (
            <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 font-semibold text-rose-800">
              לא הצלחנו לפתוח את פורטל הלקוחות. אפשר לנסות שוב בעוד רגע.
            </p>
          )}

          <div className="mt-8 flex flex-wrap gap-3">
            {billing?.customerId ? (
              <form action="/account/portal" method="post">
                <button
                  type="submit"
                  className="rounded-full gradient-bg px-6 py-3 text-base font-bold text-white shadow-lg shadow-violet-500/30"
                >
                  ניהול מנוי וחשבוניות
                </button>
              </form>
            ) : (
              <Link
                href="/prices"
                className="rounded-full gradient-bg px-6 py-3 text-base font-bold text-white shadow-lg shadow-violet-500/30"
              >
                לבחירת מסלול
              </Link>
            )}
            {canCancel ? <CancelSubscriptionButton /> : null}
            {!billing?.hasPaidAccess && billing?.customerId ? (
              <Link
                href="/prices"
                className="rounded-full border border-violet-200 bg-white px-6 py-3 text-base font-semibold text-violet-800"
              >
                לחידוש מנוי
              </Link>
            ) : null}
            {canOpenReport ? (
              <Link
                href="/home"
                className="rounded-full border border-violet-200 bg-white px-6 py-3 text-base font-semibold text-violet-800"
              >
                לאזור שלי
              </Link>
            ) : null}
            {admin ? (
              <Link
                href="/manage"
                className="rounded-full border border-violet-200 bg-white px-6 py-3 text-base font-semibold text-violet-800"
              >
                ניהול האתר
              </Link>
            ) : null}
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                className="rounded-full border border-violet-200 bg-white px-6 py-3 text-base font-semibold text-violet-800"
              >
                יציאה
              </button>
            </form>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
