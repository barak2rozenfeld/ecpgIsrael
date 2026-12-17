import Link from "next/link";
import Reveal from "@/components/Reveal";
import { tiers } from "@/lib/tiers";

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
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

export default function Pricing() {
  return (
    <section id="pricing" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-16">
      <Reveal>
        <div className="text-center">
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            מסלול לכל מדריכה
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-600">
            מתחילות בחינם, משדרגות כשרוצות עוד. בלי התחייבות.
          </p>
        </div>
      </Reveal>

      <div className="mt-12 grid items-stretch gap-6 lg:grid-cols-3">
        {tiers.map((t, i) => (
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
                  t.highlighted ? "text-white/80" : "text-slate-500"
                }`}
              >
                {t.tagline}
              </p>

              <div className="mt-5 flex items-end gap-2">
                <span className="text-4xl font-extrabold">{t.price}</span>
                <span
                  className={`pb-1 text-sm ${
                    t.highlighted ? "text-white/80" : "text-slate-500"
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
                        t.highlighted ? "text-white/95" : "text-slate-600"
                      }
                    >
                      {f}
                    </span>
                  </li>
                ))}
              </ul>

              <Link
                href={t.cta.href}
                className={`mt-8 rounded-full px-6 py-3.5 text-center text-base font-bold transition-transform hover:scale-[1.03] ${
                  t.highlighted
                    ? "bg-white text-violet-700 shadow-xl"
                    : "gradient-bg text-white shadow-lg shadow-violet-500/30"
                }`}
              >
                {t.cta.label}
              </Link>
            </div>
          </Reveal>
        ))}
      </div>

      <p className="mt-8 text-center text-sm text-slate-500">
        המחירים אינדיקטיביים וניתנים לעדכון · כולל מע״מ ייקבע בהמשך
      </p>
    </section>
  );
}
