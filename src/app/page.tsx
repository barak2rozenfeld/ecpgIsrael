import Link from "next/link";
import Background from "@/components/Background";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PricingSection from "@/components/PricingSection";
import Reveal from "@/components/Reveal";

function Icon({ path }: { path: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-6 w-6"
      aria-hidden
    >
      {path}
    </svg>
  );
}

const features = [
  {
    title: "עברית מלאה וכיוון מימין לשמאל",
    text: "הטופס, הדוח וה־PDF כתובים בעברית תקינה, מיושרים לימין, בלי ג׳יבריש.",
    icon: (
      <>
        <path d="M4 7h16" />
        <path d="M4 12h10" />
        <path d="M4 17h7" />
      </>
    ),
  },
  {
    title: "PDF מעוצב ומקצועי",
    text: "לחיצה אחת מפיקה דוח מסודר עם טבלה צבעונית, מוכן לשליחה.",
    icon: (
      <>
        <path d="M7 3h7l5 5v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
        <path d="M14 3v5h5" />
        <path d="M9 13h6M9 17h4" />
      </>
    ),
  },
  {
    title: "שיתוף בוואטסאפ",
    text: "אפשר לשתף את קובץ הדוח במכשיר שתומך בכך. במחשב הקובץ יורד, ונפתחת הודעת וואטסאפ מוכנה.",
    icon: (
      <>
        <path d="M21 11.5a8.5 8.5 0 0 1-12.3 7.6L3 21l1.9-5.7A8.5 8.5 0 1 1 21 11.5Z" />
      </>
    ),
  },
  {
    title: "מהיר ונוח",
    text: "בלי התקנות ובלי ניירת. אפשר להיכנס, למלא ולסיים בכמה דקות.",
    icon: (
      <>
        <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />
      </>
    ),
  },
];

const steps = [
  {
    n: "1",
    title: "בחירת מסלול ותשלום",
    text: "בסיסי למילוי דוח, PDF ווואטסאפ. מקצועי גם לשמירה אוטומטית, הדוחות שלי, מיתוג, והילי העוזרת האישית.",
  },
  {
    n: "2",
    title: "הרשמה והתחברות",
    text: "אחרי התשלום אפשר לפתוח חשבון עם אותו אימייל. מי שהוזמן לארגון נרשם עם האימייל שהוזמן.",
  },
  {
    n: "3",
    title: "מילוי, הפקה ושיתוף",
    text: "אפשר למלא את דוח ההדרכה, להפיק PDF מעוצב ולשלוח בוואטסאפ.",
  },
];

export default function Home() {
  return (
    <>
      <Background />
      <Navbar />

      <main id="main" tabIndex={-1} className="flex-1">
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-14 pb-20 lg:grid-cols-2 lg:pt-20">
          <Reveal>
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-white/70 px-4 py-1.5 text-sm font-semibold text-violet-700 shadow-sm">
                <span className="h-2 w-2 rounded-full gradient-bg" />
                דוחות הדרכה לגיל הרך
              </span>
              <h1 className="mt-6 text-4xl font-extrabold leading-[1.15] tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
                דוח הדרכה מקצועי
                <br />
                <span className="gradient-text">בעברית, בדקות.</span>
              </h1>
              <p className="mt-6 max-w-lg text-lg leading-8 text-slate-700">
                טופס תיעוד למדריכות ולמדריכים חינוכיים: אפשר למלא את דוח ההדרכה,
                להפיק PDF מעוצב ולשתף בוואטסאפ, בלי ניירת ובלי כאב ראש.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="/prices"
                  className="rounded-full gradient-bg px-7 py-3.5 text-base font-bold text-white shadow-xl shadow-violet-500/30 transition-transform hover:scale-[1.04]"
                >
                  להתחיל עכשיו
                </Link>
                <Link
                  href="#how"
                  className="rounded-full border border-violet-200 bg-white/70 px-7 py-3.5 text-base font-bold text-violet-700 transition-colors hover:bg-violet-50"
                >
                  איך זה עובד
                </Link>
              </div>
            </div>
          </Reveal>

          <Reveal delay={0.15}>
            <HeroPreview />
          </Reveal>
        </section>

        {/* Features */}
        <section id="features" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-10">
          <Reveal>
            <div className="text-center">
              <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                כל מה שצריך כדי לסיים דוח במהירות
              </h2>
              <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-700">
                בנוי במיוחד לעבודה של מדריכות ומדריכים בשטח. פשוט, מהיר ובעברית.
              </p>
            </div>
          </Reveal>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((f, i) => (
              <Reveal key={f.title} delay={i * 0.08}>
                <div className="h-full rounded-3xl border border-white/80 bg-white/80 p-6 shadow-lg shadow-violet-900/5 backdrop-blur-sm transition-transform hover:-translate-y-1">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl gradient-bg text-white shadow-lg shadow-violet-500/30">
                    <Icon path={f.icon} />
                  </div>
                  <h3 className="mt-5 text-lg font-bold text-slate-900">
                    {f.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-slate-700">
                    {f.text}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-16">
          <Reveal>
            <div className="text-center">
              <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                שלושה צעדים לדוח מוכן
              </h2>
            </div>
          </Reveal>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {steps.map((s, i) => (
              <Reveal key={s.n} delay={i * 0.1}>
                <div className="h-full rounded-3xl border border-white/80 bg-white/80 p-7 shadow-lg shadow-violet-900/5 backdrop-blur-sm">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-100 text-xl font-extrabold text-violet-700">
                    {s.n}
                  </div>
                  <h3 className="mt-5 text-xl font-bold text-slate-900">
                    {s.title}
                  </h3>
                  <p className="mt-2 text-base leading-7 text-slate-700">
                    {s.text}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Pricing */}
        <PricingSection showCoupon={false} />

        {/* CTA */}
        <section className="mx-auto max-w-6xl px-5 py-10">
          <Reveal>
            <div className="relative overflow-hidden rounded-[2rem] gradient-bg px-8 py-14 text-center shadow-2xl shadow-violet-500/30">
              <div className="absolute -top-16 right-10 h-48 w-48 rounded-full bg-white/15 blur-2xl" />
              <div className="absolute -bottom-16 left-10 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
              <h2 className="relative text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                אפשר ליצור עכשיו את הדוח הראשון.
              </h2>
              <p className="relative mx-auto mt-4 max-w-xl text-lg text-white/90">
                אפשר לבחור מסלול, לשלם ולהירשם עם אותו אימייל. מי שהוזמן לארגון נרשם עם האימייל שהוזמן, ואז אפשר למלא את דוח ההדרכה.
              </p>
              <Link
                href="/prices"
                className="relative mt-8 inline-block rounded-full bg-white px-8 py-3.5 text-base font-bold text-violet-700 shadow-xl transition-transform hover:scale-[1.04]"
              >
                להתחיל עכשיו
              </Link>
            </div>
          </Reveal>
        </section>
      </main>

      <Footer />
    </>
  );
}

function HeroPreview() {
  return (
    <div className="relative animate-float" aria-hidden="true">
      <div className="absolute inset-0 -z-10 translate-x-6 translate-y-6 rounded-[2rem] gradient-bg opacity-20 blur-2xl" />
      <div className="rounded-[2rem] border border-white/80 bg-white/90 p-6 shadow-2xl shadow-violet-900/10 backdrop-blur">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-violet-600">
              דוח הדרכה
            </div>
            <div className="text-lg font-extrabold text-slate-900">
              מעון הדקל
            </div>
          </div>
          <div className="rounded-xl gradient-bg px-3 py-1.5 text-xs font-bold text-white">
            PDF
          </div>
        </div>

        <div className="mt-5 overflow-hidden rounded-2xl border border-slate-100">
          <div className="grid grid-cols-3 gradient-bg px-3 py-2 text-[11px] font-bold text-white">
            <span>כיתה</span>
            <span>רפלקטיבית</span>
            <span>אופרטיבית</span>
          </div>
          {[
            ["מנהלת", "bg-violet-50"],
            ["תינוקות", "bg-sky-50"],
            ["פעוטות", "bg-emerald-50"],
            ["בוגרים", "bg-amber-50"],
          ].map(([label, bg]) => (
            <div
              key={label}
              className={`grid grid-cols-3 items-center px-3 py-2.5 text-[11px] text-slate-600 ${bg}`}
            >
              <span className="font-bold text-slate-800">{label}</span>
              <span className="h-1.5 w-12 rounded-full bg-slate-200" />
              <span className="h-1.5 w-10 rounded-full bg-slate-200" />
            </div>
          ))}
        </div>

        <div className="mt-5 flex items-center gap-2">
          <div className="h-9 flex-1 rounded-xl bg-emerald-500/90 text-center text-xs font-bold leading-9 text-white">
            שיתוף בוואטסאפ
          </div>
          <div className="h-9 w-24 rounded-xl border border-violet-200 text-center text-xs font-bold leading-9 text-violet-700">
            הורדה
          </div>
        </div>
      </div>
    </div>
  );
}
