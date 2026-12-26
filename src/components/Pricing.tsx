"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import LegalCheckbox from "@/components/LegalCheckbox";
import PaddleCheckoutButton from "@/components/PaddleCheckoutButton";
import Reveal from "@/components/Reveal";
import SandboxBanner from "@/components/SandboxBanner";
import { isSandbox } from "@/lib/paddle";
import { tiers, tierPriceId } from "@/lib/tiers";

function PlanLink({
  href,
  className,
  children,
}: {
  href: string;
  className: string;
  children: ReactNode;
}) {
  const external = href.startsWith("mailto:") || href.startsWith("http");
  if (external) {
    return (
      <a
        href={href}
        className={className}
        {...(href.startsWith("http")
          ? { target: "_blank", rel: "noopener noreferrer" }
          : {})}
      >
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

function Check() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="mt-0.5 h-4 w-4 flex-none"
      aria-hidden
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

export default function Pricing({
  customerEmail,
  paddleCustomerId,
  signedInPlan = "none",
  billingUnknown = false,
}: {
  countryCode?: string;
  customerEmail?: string;
  paddleCustomerId?: string;
  /** A subscriber changes the plan in the account, and never buys a second one. */
  signedInPlan?: "basic" | "guide" | "org" | "admin" | "none";
  /** The subscription could not be checked, so nothing is sold right now. */
  billingUnknown?: boolean;
}) {
  const [approved, setApproved] = useState(false);
  const [approvalError, setApprovalError] = useState("");
  const canBuy = signedInPlan === "none" && !billingUnknown;

  function askForApproval() {
    setApprovalError("כדי להמשיך לתשלום צריך לאשר את התנאים.");
    const box = document.getElementById("pricing-legal");
    box?.scrollIntoView({ block: "center" });
    box?.focus({ preventScroll: true });
  }

  return (
    <>
      <SandboxBanner />
      <section id="pricing" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-16">
        <h2 className="sr-only">מסלולים</h2>
        <Reveal>
          <p className="mx-auto max-w-2xl text-center text-lg text-slate-700">
            {isSandbox
              ? "מנוי חודשי. אפשר לבחור את מה שמתאים לעבודה. זו סביבת בדיקה, בלי חיוב אמיתי."
              : "מנוי חודשי. אפשר לבחור את מה שמתאים לעבודה."}
          </p>
        </Reveal>

        {canBuy ? (
          <div className="mx-auto mt-8 max-w-2xl rounded-3xl border border-violet-200 bg-white p-5 shadow-lg shadow-violet-900/5">
            <p className="mb-4 text-right text-sm leading-6 text-slate-700">
              {customerEmail ? (
                <>
                  התשלום יירשם על החשבון המחובר:{" "}
                  <span dir="ltr" className="font-semibold text-slate-900">
                    {customerEmail}
                  </span>
                  .
                </>
              ) : (
                <>
                  קודם משלמים, ואחר כך נרשמים לאתר <strong>עם אותו אימייל שהוזן בקופה</strong>.
                  כבר יש חשבון או מנוי?{" "}
                  <Link href="/login?next=/prices" className="font-semibold text-violet-800 underline underline-offset-2">
                    כדאי להתחבר קודם
                  </Link>
                  , כדי לא לשלם פעמיים.
                </>
              )}
            </p>
            <LegalCheckbox
              id="pricing-legal"
              checked={approved}
              onChange={(checked) => {
                setApproved(checked);
                if (checked) setApprovalError("");
              }}
              error={approvalError}
              withRefunds
            />
          </div>
        ) : null}

        {billingUnknown ? (
          <p role="status" className="mx-auto mt-8 max-w-2xl rounded-3xl border border-amber-500 bg-amber-50 p-5 text-right text-sm font-semibold leading-6 text-amber-950">
            לא הצלחנו לבדוק כרגע אם כבר יש מנוי בחשבון, ולכן הרכישה סגורה לזמן קצר. אם כבר שולם, אין צורך לשלם שוב. אפשר לרענן את העמוד בעוד כמה דקות.
          </p>
        ) : null}

        <div className="mt-12 grid items-stretch gap-6 lg:grid-cols-3">
          {tiers.map((t, i) => {
            const priceId = tierPriceId(t, "month");
            const hasPlan = signedInPlan === "basic" || signedInPlan === "guide";
            const isCurrentPlan = hasPlan && t.id === signedInPlan;
            const manageHref = signedInPlan === "org" ? "/org" : "/home#subscription";

            return (
              <Reveal key={t.id} delay={i * 0.08}>
                <div
                  className={`relative flex h-full flex-col rounded-[2rem] p-7 shadow-lg backdrop-blur-sm transition-transform hover:-translate-y-1 ${
                    t.highlighted
                      ? "gradient-bg text-white shadow-2xl shadow-violet-500/30"
                      : "border border-white/80 bg-white/80 text-slate-900 shadow-violet-900/5"
                  }`}
                >
                  {t.badge && (
                    <span className="absolute -top-3 right-7 rounded-full bg-white px-4 py-1 text-xs font-bold text-violet-700 shadow-md">
                      {t.badge}
                    </span>
                  )}

                  <h3
                    className={`text-xl font-extrabold ${
                      t.highlighted ? "text-white" : "text-slate-900"
                    }`}
                  >
                    {t.name}
                  </h3>
                  <p
                    className={`mt-1 text-sm ${
                      t.highlighted ? "text-white" : "text-slate-600"
                    }`}
                  >
                    {t.tagline}
                  </p>

                  <div className="mt-5 flex items-end gap-2">
                    <span className="text-4xl font-extrabold">{t.price}</span>
                    <span
                      className={`pb-1 text-sm ${
                        t.highlighted ? "text-white" : "text-slate-600"
                      }`}
                    >
                      {t.period}
                    </span>
                  </div>

                  <ul className="mt-6 flex-1 space-y-3 text-sm">
                    {t.features.map((f) => (
                      <li key={f} className="flex items-start gap-2.5">
                        <span
                          className={
                            t.highlighted ? "text-white" : "text-violet-600"
                          }
                        >
                          <Check />
                        </span>
                        <span
                          className={
                            t.highlighted ? "text-white" : "text-slate-700"
                          }
                        >
                          {f}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {!canBuy && t.id !== "org" ? (
                    <PlanLink
                      href={manageHref}
                      className={`mt-8 rounded-full px-6 py-3.5 text-center text-base font-bold ${
                        t.highlighted
                          ? "bg-white text-violet-700 shadow-xl"
                          : "gradient-bg text-white shadow-lg shadow-violet-500/30"
                      }`}
                    >
                      {isCurrentPlan
                        ? "המסלול הנוכחי, לפרטים באזור שלי"
                        : hasPlan
                          ? "לשינוי המסלול באזור שלי"
                          : "לאזור שלי"}
                    </PlanLink>
                  ) : priceId ? (
                    <div className="mt-8">
                      <PaddleCheckoutButton
                        priceId={priceId}
                        customerEmail={customerEmail}
                        paddleCustomerId={paddleCustomerId}
                        approved={approved}
                        onNeedApproval={askForApproval}
                        className={`block rounded-full px-6 py-3.5 text-center text-base font-bold transition-transform hover:scale-[1.03] ${
                          t.highlighted
                            ? "bg-white text-violet-700 shadow-xl"
                            : "gradient-bg text-white shadow-lg shadow-violet-500/30"
                        }`}
                      >
                        {t.cta.label}
                      </PaddleCheckoutButton>
                    </div>
                  ) : (
                    <PlanLink
                      href={t.cta.href}
                      className={`mt-8 rounded-full px-6 py-3.5 text-center text-base font-bold transition-transform hover:scale-[1.03] ${
                        t.highlighted
                          ? "bg-white text-violet-700 shadow-xl"
                          : "gradient-bg text-white shadow-lg shadow-violet-500/30"
                      }`}
                    >
                      {t.cta.label}
                    </PlanLink>
                  )}
                  {t.secondaryCta && (
                    <PlanLink
                      href={t.secondaryCta.href}
                      className="mt-3 text-center text-sm font-semibold text-violet-700 hover:underline"
                    >
                      {t.secondaryCta.label}
                      {t.secondaryCta.href.startsWith("http") ? (
                        <span className="sr-only"> (נפתח בחלון חדש)</span>
                      ) : null}
                    </PlanLink>
                  )}
                </div>
              </Reveal>
            );
          })}
        </div>

        <p className="mx-auto mt-8 max-w-3xl text-center text-sm leading-6 text-slate-700">
          המנוי מתחדש ומחויב אוטומטית בכל חודש, עד לביטול. אפשר לבטל בכל עת מהאזור שלי או בעמוד{" "}
          <Link href="/cancel" className="font-semibold text-violet-800 underline underline-offset-2">
            ביטול עסקה
          </Link>
          . אחרי הרכישה Paddle שולח למייל אישור וחשבונית. את השירות מפעיל אדם פרטי, והפרטים
          מופיעים ב
          <Link href="/terms#operator" className="font-semibold text-violet-800 underline underline-offset-2">
            תנאי השימוש
          </Link>
          .
        </p>
        <p className="mx-auto mt-3 max-w-3xl text-center text-sm text-slate-600">
          המחירים בשקלים. בישראל הקופה של Paddle מציגה מע״מ 0, כי Paddle לא גובה מע״מ ישראלי. חלון התשלום אינו זמין בעברית, ומוצג באנגלית או בשפת הדפדפן.
        </p>
      </section>
    </>
  );
}
