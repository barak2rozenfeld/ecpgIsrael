import type { Metadata } from "next";
import Link from "next/link";
import AccountProfileForm from "@/components/AccountProfileForm";
import Background from "@/components/Background";
import BrandLogoSettings from "@/components/BrandLogoSettings";
import CancelSubscriptionButton from "@/components/CancelSubscriptionButton";
import ChangePlanButtons from "@/components/ChangePlanButtons";
import DeleteAccountButton from "@/components/DeleteAccountButton";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import MarketingChoice from "@/components/MarketingChoice";
import OrgInviteBanner from "@/components/OrgInviteBanner";
import ResumeSubscriptionButton from "@/components/ResumeSubscriptionButton";
import SandboxBanner from "@/components/SandboxBanner";
import SignOutButton from "@/components/SignOutButton";
import VideoShowcase from "@/components/VideoShowcase";
import { getAdminUser } from "@/lib/admin";
import { refreshBilling } from "@/lib/billing-refresh";
import { hasLegalApproval, marketingChoice } from "@/lib/legal-consent";
import { isRetiredPriceId } from "@/lib/paddle-access";
import { pendingInviteForEmail } from "@/lib/org";
import { userPaidAccess } from "@/lib/paid-access";
import { getAccountBilling } from "@/lib/paddle-portal";
import { getPlanFeatures } from "@/lib/plan-access";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { getProfile, getUser } from "@/lib/supabase/user";

export const metadata: Metadata = {
  title: "האזור שלי",
  robots: { index: false, follow: false },
};

function planLabel(plan: string) {
  switch (plan) {
    case "basic":
      return "בסיסי";
    case "guide":
      return "מקצועי";
    case "org":
      return "ארגוני";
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
      return "פעיל, לפני החיוב הראשון";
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

export default async function SignedInHomePage({
  searchParams,
}: {
  searchParams: Promise<{ portal?: string; need?: string; cancel?: string }>;
}) {
  const user = await getUser();
  if (user?.email) await refreshBilling(user.id, user.email);
  const profile = await getProfile();
  const features = await getPlanFeatures();
  const billing = await getAccountBilling();
  const admin = await getAdminUser();
  const params = await searchParams;
  const pendingInvite =
    user?.email && features.plan !== "org"
      ? await pendingInviteForEmail(user.email)
      : null;
  let pendingOrgName = "";
  if (pendingInvite && isAdminConfigured()) {
    const adminClient = createAdminClient();
    const { data: org } = await adminClient
      .from("orgs")
      .select("name, active")
      .eq("id", pendingInvite.org_id)
      .maybeSingle();
    if (org && org.active !== false) {
      pendingOrgName = (org.name as string) || "ארגון";
    }
  }
  let marketingOptIn = false;
  if (user && isAdminConfigured()) {
    marketingOptIn = await marketingChoice(user.id).catch(() => false);
  }
  const needsApproval = user ? !(await hasLegalApproval(user.id)) : false;
  const name = profile?.full_name?.trim();
  const canOpenReport = features.plan !== "none";
  // Paddle did not answer. That does not mean there is no subscription.
  const billingUnknown =
    !canOpenReport && (params.need === "retry" || (await userPaidAccess()) === "unknown");
  const noPlanText = billingUnknown
    ? "לא הצלחנו לבדוק את המנוי כרגע. אפשר לנסות שוב בעוד כמה דקות."
    : "כדי ליצור דוח צריך מנוי פעיל.";
  // The account exists and was never paid for, for example after leaving the checkout.
  const neverPaid =
    !canOpenReport &&
    !billingUnknown &&
    !billing?.subscription &&
    !features.canAccessHistory &&
    !(pendingInvite && pendingOrgName);
  const canResume =
    Boolean(billing?.hasPaidAccess) &&
    billing?.subscription?.scheduled_change_action === "cancel";
  const canCancel =
    Boolean(billing?.subscription) &&
    billing?.hasPaidAccess &&
    billing?.subscription?.status !== "canceled" &&
    billing?.subscription?.scheduled_change_action !== "cancel";
  const canChangePlan =
    (features.plan === "basic" || features.plan === "guide") &&
    Boolean(billing?.hasPaidAccess) &&
    billing?.subscription?.status !== "past_due" &&
    billing?.subscription?.scheduled_change_action !== "cancel";

  // Why the plan button is missing, for a subscriber who looks for it.
  const changeBlocked =
    (features.plan === "basic" || features.plan === "guide") && billing?.hasPaidAccess
      ? billing.subscription?.scheduled_change_action === "cancel"
        ? "כדי להחליף מסלול, קודם לוחצים על ״ביטול הביטול והמשך המנוי״."
        : billing.subscription?.status === "past_due"
          ? "אפשר להחליף מסלול אחרי שהתשלום יוסדר."
          : ""
      : "";

  return (
    <>
      <Background />
      <Navbar />
      <SandboxBanner />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-3xl flex-1 px-5 py-16">
        <div className="rounded-[2rem] border border-white/80 bg-white/85 p-8 shadow-xl shadow-violet-900/5">
          <p className="text-sm font-semibold text-emerald-800">החיבור לאתר פעיל</p>
          <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
            {name ? `שלום, ${name}` : "האזור שלי"}
          </h1>
          <p className="mt-3 text-slate-700">
            {features.canAccessHistory
              ? "אפשר למלא דוח חדש, או לפתוח דוחות שכבר נשמרו."
              : canOpenReport
                ? "אפשר למלא דוח הדרכה, להוריד PDF או Word ולשלוח בוואטסאפ או במייל."
                : pendingInvite && pendingOrgName
                  ? "אחרי אישור ההזמנה לארגון אפשר ליצור דוח."
                  : noPlanText}
          </p>
          {features.canUseHili && !needsApproval ? (
            <p className="mt-3 text-sm text-slate-700">
              הילי העוזרת האישית זמינה מהאווטאר בפינת המסך. אפשר להתכתב איתה כבר מהאזור שלי.
            </p>
          ) : null}
          {user?.email ? (
            <p className="mt-2 text-sm text-slate-600" dir="ltr">
              {user.email}
            </p>
          ) : null}
          {needsApproval ? (
            <div className="mt-6 rounded-2xl bg-amber-50 px-5 py-4">
              <p className="font-semibold text-amber-950">
                בחשבון הזה עוד לא נרשם אישור לתנאי השימוש ולמדיניות הפרטיות.
              </p>
              <p className="mt-2 text-sm text-slate-700">
                האישור נדרש פעם אחת, לפני מילוי דוח ולפני שימוש בהילי.
              </p>
              <Link
                href="/approve"
                className="mt-4 inline-flex rounded-full gradient-bg px-5 py-2.5 text-sm font-bold text-white"
              >
                לקריאה ולאישור
              </Link>
            </div>
          ) : null}
          {pendingInvite && pendingOrgName ? (
            <OrgInviteBanner
              orgName={pendingOrgName}
              roleLabel={pendingInvite.role === "admin" ? "ניהול הארגון" : "צוות הדרכה"}
            />
          ) : null}
          {neverPaid ? (
            <div className="mt-6 rounded-2xl border border-violet-200 bg-violet-50 px-5 py-4">
              <p className="font-bold text-slate-900">החשבון נפתח, ונשאר רק להשלים את התשלום.</p>
              <p className="mt-2 text-sm leading-6 text-slate-700">
                אפשר להמשיך מכאן, בלי להירשם שוב. אחרי התשלום מילוי הדוח נפתח. אם כבר שולם, כדאי לרענן את העמוד בעוד דקה ולבדוק שהחשבון נפתח עם אותו אימייל.
              </p>
              <Link href="/prices" className="mt-4 inline-flex rounded-full gradient-bg px-5 py-2.5 text-sm font-bold text-white">
                להשלמת התשלום
              </Link>
            </div>
          ) : null}

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {canOpenReport ? (
              <Link
                href="/report"
                className="rounded-2xl border border-violet-200 bg-violet-50 px-5 py-6 transition-colors hover:bg-violet-100"
              >
                <h2 className="text-xl font-extrabold text-slate-900">מילוי דוח</h2>
                <p className="mt-2 text-sm text-slate-700">
                  אפשר למלא את טופס ההדרכה, להוריד PDF או Word ולשלוח בוואטסאפ או במייל.
                </p>
              </Link>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-5 py-6">
                <h2 className="text-xl font-extrabold text-slate-900">מילוי דוח</h2>
                <p className="mt-2 text-sm text-slate-700">
                  {pendingInvite && pendingOrgName
                    ? "אחרי אישור ההזמנה לארגון אפשר ליצור דוח."
                    : noPlanText}
                </p>
                <Link
                  href={billingUnknown ? "/report" : "/prices"}
                  className="mt-4 inline-flex text-sm font-semibold text-violet-800 underline-offset-2 hover:underline"
                >
                  {billingUnknown ? "לנסות שוב" : "לבחירת מסלול"}
                </Link>
              </div>
            )}

            {features.canAccessHistory ? (
              <Link
                href="/history"
                className="rounded-2xl border border-violet-200 bg-white px-5 py-6 transition-colors hover:bg-violet-50"
              >
                <h2 className="text-xl font-extrabold text-slate-900">
                  הדוחות שלי
                </h2>
                <p className="mt-2 text-sm text-slate-700">
                  אפשר לסנן דוחות שנשמרו, לצפות בדוח, לשלוח בוואטסאפ או במייל, להוריד PDF או Word, למלא דוח דומה או למחוק.
                </p>
              </Link>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-5 py-6">
                <h2 className="text-xl font-extrabold text-slate-900">
                  הדוחות שלי
                </h2>
                <p className="mt-2 text-sm text-slate-700">
                  שמירה אוטומטית והדוחות שלי כלולים במסלול מקצועי ובמסלול ארגוני.
                </p>
                {canChangePlan && features.plan === "basic" ? (
                  <div className="mt-4">
                    <ChangePlanButtons currentPlan="basic" />
                    <p className="mt-2 text-sm text-slate-600">
                      השדרוג מחליף את המנוי הקיים. לא נפתח מנוי נוסף.
                    </p>
                  </div>
                ) : (
                  <Link
                    href="#subscription"
                    className="mt-4 inline-flex text-sm font-semibold text-violet-800 underline-offset-2 hover:underline"
                  >
                    לפרטי המנוי
                  </Link>
                )}
              </div>
            )}
          </div>

          <details className="mt-8 rounded-2xl border border-violet-100 bg-violet-50/60 p-5">
            <summary className="cursor-pointer text-base font-bold text-violet-800">
              מדריך שימוש במערכת: צפייה בסרטון קצר
            </summary>
            <p className="mt-2 text-sm text-slate-700">
              איך ממלאים דוח, מפיקים PDF או Word, שומרים ומשתפים בוואטסאפ או במייל.
            </p>
            <div className="mt-4">
              <VideoShowcase src="/videos/user-manual.mp4" />
            </div>
          </details>

          {features.canBrandReport ? (
            <BrandLogoSettings initialLogo={features.brandLogo} />
          ) : null}

          <AccountProfileForm
            initialName={profile?.full_name?.trim() ?? ""}
            initialPhone={profile?.phone?.trim() ?? ""}
          />

          <MarketingChoice initial={marketingOptIn} />

          <section id="subscription" className="mt-10 scroll-mt-24 border-t border-violet-100 pt-8">
            <h2 className="text-2xl font-extrabold text-slate-900">מנוי ותשלום</h2>
            <dl className="mt-6 grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl bg-violet-50 px-4 py-3">
                <dt className="text-sm font-semibold text-violet-800">המסלול שלי</dt>
                <dd className="mt-1 text-lg font-bold text-slate-900">
                  {billingUnknown ? "לא ידוע כרגע" : planLabel(features.plan)}
                </dd>
              </div>
              <div className="rounded-2xl bg-violet-50 px-4 py-3">
                <dt className="text-sm font-semibold text-violet-800">סטטוס מנוי</dt>
                <dd className="mt-1 text-lg font-bold text-slate-900">
                  {features.plan === "org"
                    ? "דרך הארגון"
                    : billingUnknown
                      ? "לא ידוע כרגע"
                      : neverPaid
                        ? "ממתין לתשלום"
                        : statusLabel(billing?.subscription?.status)}
                </dd>
              </div>
              <div className="rounded-2xl bg-violet-50 px-4 py-3">
                <dt className="text-sm font-semibold text-violet-800">גישה לדוח</dt>
                <dd className="mt-1 text-lg font-bold text-slate-900">
                  {canOpenReport ? "פתוחה" : billingUnknown ? "בבדיקה" : "סגורה"}
                </dd>
              </div>
            </dl>
            <p className="mt-4 text-sm text-slate-700">
              {features.plan === "basic"
                ? "במסלול הבסיסי אפשר למלא דוח, להוריד PDF או Word ולשלוח בוואטסאפ או במייל."
                : features.canSaveHistory
                  ? "במסלול הזה הדוח נשמר אוטומטית, ואפשר לחזור לדוחות שלי, לבחור מעון קיים ולהוסיף לוגו."
                : features.canAccessHistory
                  ? "אפשר לפתוח דוחות שנשמרו קודם, לצפות בהם או למחוק אותם. שמירת דוחות חדשים כלולה במסלול מקצועי ובמסלול ארגוני."
                  : pendingInvite && pendingOrgName
                    ? "אחרי אישור ההזמנה לארגון אפשר ליצור דוח."
                    : noPlanText}
            </p>

            {params.need === "plan" && (
              <p role="alert" className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950">
                כדי ליצור דוח צריך מנוי פעיל. אם כבר שולם, כדאי לבדוק שהחשבון נפתח עם
                אותו אימייל. אם המנוי בוטל, אפשר לבחור מסלול מחדש.
              </p>
            )}

            {(params.need === "retry" || billingUnknown) && (
              <p role="alert" className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950">
                לא הצלחנו לבדוק את המנוי מול Paddle כרגע. אין צורך לשלם שוב. אפשר לנסות לפתוח
                את הדוח בעוד כמה דקות.
              </p>
            )}

            {(params.cancel === "scheduled" ||
              billing?.subscription?.scheduled_change_action === "cancel") &&
              billing?.hasPaidAccess && (
                <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950">
                  המנוי יבוטל בסוף התקופה הנוכחית. לא יתבצע חיוב נוסף, והגישה
                  נשארת פתוחה עד שהסטטוס מתעדכן לביטול.
                  {billing?.subscription?.status === "past_due"
                    ? " אם יש תשלום באיחור על התקופה הנוכחית, Paddle עשוי להמשיך לנסות לגבות אותו עד סוף התקופה."
                    : ""}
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
              {neverPaid ? (
                <Link href="/prices" className="rounded-full gradient-bg px-6 py-3 text-base font-bold text-white shadow-lg shadow-violet-500/30">
                  להשלמת התשלום
                </Link>
              ) : billing?.customerId ? (
                <form action="/account/portal" method="post">
                  <button
                    type="submit"
                    className="rounded-full gradient-bg px-6 py-3 text-base font-bold text-white shadow-lg shadow-violet-500/30"
                  >
                    ניהול מנוי וחשבוניות
                  </button>
                </form>
              ) : features.plan === "org" || features.plan === "admin" || billingUnknown ? null : (
                <Link
                  href="/prices"
                  className="rounded-full gradient-bg px-6 py-3 text-base font-bold text-white shadow-lg shadow-violet-500/30"
                >
                  לבחירת מסלול
                </Link>
              )}
            {canChangePlan && (features.plan === "basic" || features.plan === "guide") ? (
              <ChangePlanButtons currentPlan={features.plan} />
            ) : null}
            {canCancel ? (
              <CancelSubscriptionButton
                legacyPrice={isRetiredPriceId(billing?.subscription?.price_id)}
              />
            ) : null}
            {canResume ? <ResumeSubscriptionButton /> : null}
            {features.plan === "org" ? (
              <Link
                href="/org"
                className="rounded-full border border-violet-200 bg-white px-6 py-3 text-base font-semibold text-violet-800"
              >
                לוח בקרה ארגוני
              </Link>
            ) : null}
            {!neverPaid && !billing?.hasPaidAccess && billing?.customerId && features.plan !== "org" && !billingUnknown ? (
                <Link
                  href="/prices"
                  className="rounded-full border border-violet-200 bg-white px-6 py-3 text-base font-semibold text-violet-800"
                >
                  לחידוש מנוי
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
              <SignOutButton className="rounded-full border border-violet-200 bg-white px-6 py-3 text-base font-semibold text-violet-800" />
              {!admin ? <DeleteAccountButton /> : null}
            </div>
            {changeBlocked ? (
              <p className="mt-4 text-sm font-semibold text-slate-700">{changeBlocked}</p>
            ) : null}
            <p className="mt-6 text-sm text-slate-600">
              במחשב משותף כדאי לצאת בסיום העבודה. בלי פעילות החיבור מתנתק אחרי 30 דקות.
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
