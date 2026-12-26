"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import CouponBox from "@/components/CouponBox";
import PaddleCheckoutButton from "@/components/PaddleCheckoutButton";
import Reveal from "@/components/Reveal";
import SandboxBanner from "@/components/SandboxBanner";
import {
  professionalIntroCoupon,
  type PublicCoupon,
} from "@/lib/coupons";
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

function couponApplies(coupon: PublicCoupon | null, planId: string) {
  if (!coupon) return false;
  if (planId === "org") return false;
  return coupon.planId === "all" || coupon.planId === planId;
}

function shekelValue(price: string) {
  const amount = Number(price.replace(/[^\d.]/g, ""));
  return Number.isFinite(amount) ? amount : 0;
}

function formatShekel(amount: number) {
  return Number.isInteger(amount) ? `₪${amount}` : `₪${amount.toFixed(2)}`;
}

function couponCardPrice(planPrice: string, coupon: PublicCoupon | null, applies: boolean) {
  if (!applies || !coupon) return planPrice;
  if (coupon.benefitType === "intro_price" && coupon.introPrice) {
    return coupon.introPrice;
  }
  if (coupon.benefitType === "percent" && coupon.percentOff != null) {
    const discounted = shekelValue(planPrice) * (1 - coupon.percentOff / 100);
    return formatShekel(Math.max(0, Math.round(discounted * 100) / 100));
  }
  return planPrice;
}

export default function Pricing({
  customerEmail,
  paddleCustomerId,
  signedInPlan = "none",
  showCoupon = true,
}: {
  countryCode?: string;
  customerEmail?: string;
  paddleCustomerId?: string;
  /** A subscriber changes the plan in the account, and never buys a second one. */
  signedInPlan?: "basic" | "guide" | "org" | "admin" | "none";
  showCoupon?: boolean;
}) {
  const [coupon, setCoupon] = useState<PublicCoupon | null>(null);

  useEffect(() => {
    if (!showCoupon) return;
    try {
      const saved = sessionStorage.getItem("coupon");
      if (!saved) return;
      fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: saved }),
      })
        .then((res) => res.json())
        .then((data: { coupon?: PublicCoupon }) => {
          if (data.coupon) setCoupon(data.coupon);
        })
        .catch(() => {
          /* ignore */
        });
    } catch {
      /* ignore */
    }
  }, [showCoupon]);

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

        <div className="mt-12 grid items-stretch gap-6 lg:grid-cols-3">
          {tiers.map((t, i) => {
            const showIntro = couponApplies(coupon, t.id);
            const href =
              showIntro && coupon
                ? `${t.cta.href}?coupon=${coupon.code}`
                : t.cta.href;
            const introPrice = couponCardPrice(t.price, coupon, showIntro);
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
                    <span className="text-4xl font-extrabold">{introPrice}</span>
                    <span
                      className={`pb-1 text-sm ${
                        t.highlighted ? "text-white" : "text-slate-600"
                      }`}
                    >
                      {t.period}
                    </span>
                  </div>
                  {showCoupon && t.id === "guide" && (
                    <p
                      className={`mt-2 text-sm ${
                        t.highlighted ? "text-white" : "text-slate-700"
                      }`}
                    >
                      {showIntro && coupon
                        ? coupon.summary
                        : `עם קוד קופון: ${professionalIntroCoupon.introPrice} לחודש ל־3 החודשים הראשונים`}
                    </p>
                  )}
                  {showCoupon && showIntro && coupon && t.id !== "guide" && (
                    <p className="mt-2 text-sm text-slate-700">
                      {coupon.summary}
                    </p>
                  )}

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

                  {signedInPlan !== "none" && t.id !== "org" ? (
                    <PlanLink
                      href={manageHref}
                      className={`mt-8 rounded-full px-6 py-3.5 text-center text-base font-bold ${
                        t.highlighted
                          ? "bg-white text-violet-700 shadow-xl"
                          : "gradient-bg text-white shadow-lg shadow-violet-500/30"
                      }`}
                    >
                      {isCurrentPlan
                        ? "המסלול הנוכחי"
                        : hasPlan
                          ? "לשינוי המסלול באזור שלי"
                          : "לאזור שלי"}
                    </PlanLink>
                  ) : priceId ? (
                    <div className="mt-8">
                      <PaddleCheckoutButton
                        priceId={priceId}
                        discountCode={
                          showCoupon && showIntro && coupon
                            ? coupon.code
                            : undefined
                        }
                        customerEmail={customerEmail}
                        paddleCustomerId={paddleCustomerId}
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
                      href={href}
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

        {showCoupon ? (
          <CouponBox applied={coupon} onApplied={setCoupon} />
        ) : null}

        <p className="mt-8 text-center text-sm text-slate-600">
          המחירים בשקלים. Paddle מחשב מס לפי מדינת הלקוח. בישראל הקופה מציגה מע״מ 0, כי Paddle לא גובה מע״מ ישראלי. חלון התשלום של Paddle מוצג באנגלית.
        </p>
      </section>
    </>
  );
}
