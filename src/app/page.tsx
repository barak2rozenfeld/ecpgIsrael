import type { Metadata } from "next";
import Link from "next/link";
import Background from "@/components/Background";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PricingSection from "@/components/PricingSection";
import Faq from "@/components/Faq";
import HiliDemo from "@/components/HiliDemo";
import SampleReport from "@/components/SampleReport";
import VideoShowcase from "@/components/VideoShowcase";
import Reveal from "@/components/Reveal";

export const metadata: Metadata = { alternates: { canonical: "/" } };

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
    text: "הטופס, הדוח וה־PDF כתובים בעברית תקינה, מיושרים לימין וקריאים.",
    icon: (
      <>
        <path d="M4 7h16" />
        <path d="M4 12h10" />
        <path d="M4 17h7" />
      </>
    ),
  },
  {
    title: "PDF מעוצב וקובץ Word",
    text: "לחיצה אחת מפיקה דוח מסודר עם טבלה צבעונית, כקובץ PDF או כקובץ Word שאפשר לערוך.",
    icon: (
      <>
        <path d="M7 3h7l5 5v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
        <path d="M14 3v5h5" />
        <path d="M9 13h6M9 17h4" />
      </>
    ),
  },
  {
    title: "שליחה בוואטסאפ ובמייל",
    text: "את קובץ ה־PDF שולחים במייל ישר מהאתר, או משתפים בוואטסאפ. במחשב הקובץ יורד, ונפתחת הודעת וואטסאפ מוכנה.",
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
    title: "בחירת מסלול",
    text: "בסיסי למילוי דוח, קובצי PDF ו־Word ושליחה בוואטסאפ ובמייל. מקצועי גם לשמירה אוטומטית, הדוחות שלי, מיתוג, והילי העוזרת האישית.",
  },
  {
    n: "2",
    title: "חשבון ותשלום",
    text: "מאמתים את האימייל בקוד קצר, פותחים חשבון ומשלמים. המנוי נפתח תוך כמה שניות.",
  },
  {
    n: "3",
    title: "מילוי, הפקה ושיתוף",
    text: "אפשר למלא את דוח ההדרכה, להפיק PDF מעוצב או Word, ולשלוח בוואטסאפ או במייל.",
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
                מסיימים את הביקור,
                <br />
                <span className="gradient-text">והדוח כבר בדרך.</span>
              </h1>
              <p className="mt-6 max-w-lg text-lg leading-8 text-slate-700">
                דוח הדרכה למדריכות ולמדריכים בגיל הרך: ממלאים טופס, מפיקים PDF מעוצב
                או Word, ושולחים בוואטסאפ או במייל. במסלול המקצועי ובמסלול הארגוני אפשר גם לספר להילי מה
                היה בביקור, והיא ממלאת טיוטה לבדיקה.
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
              <p className="mt-5 text-sm font-semibold text-slate-700">
                תשלום מאובטח דרך Paddle
              </p>
            </div>
          </Reveal>

          <Reveal delay={0.15}>
            <HiliDemo />
          </Reveal>
        </section>

        {/* Marketing video */}
        <section id="video" className="mx-auto max-w-4xl scroll-mt-24 px-5 py-6">
          <Reveal>
            <div className="text-center">
              <span className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-white/70 px-4 py-1.5 text-sm font-semibold text-violet-700 shadow-sm">
                <span className="h-2 w-2 rounded-full gradient-bg" />
                סרטון קצר
              </span>
              <h2 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                לראות את המערכת בפעולה
              </h2>
              <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-700">
                כמה דקות שמראות איך דוח הדרכה עוזר למדריכות ולמדריכים לסיים דוח מסודר ישר
                אחרי הביקור, בלי ניירת ובלי התקנות.
              </p>
            </div>
          </Reveal>
          <Reveal delay={0.1} className="mt-10 block">
            <VideoShowcase src="/videos/marketing.mp4" />
          </Reveal>
          <div className="mt-8 text-center">
            <Link
              href="/prices"
              className="inline-block rounded-full gradient-bg px-7 py-3.5 text-base font-bold text-white shadow-xl shadow-violet-500/30 transition-transform hover:scale-[1.04]"
            >
              לבחירת מסלול
            </Link>
          </div>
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

        {/* Usage video */}
        <section id="usage-video" className="mx-auto max-w-4xl scroll-mt-24 px-5 py-6">
          <Reveal>
            <div className="text-center">
              <span className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-white/70 px-4 py-1.5 text-sm font-semibold text-violet-700 shadow-sm">
                <span className="h-2 w-2 rounded-full gradient-bg" />
                סרטון שימוש
              </span>
              <h2 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                היכרות עם המערכת מבפנים
              </h2>
              <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-700">
                סיור קצר במסך: איך ממלאים דוח, מפיקים PDF או Word, ושולחים בוואטסאפ או
                במייל. אפשר להכיר את המערכת עוד לפני שפותחים חשבון.
              </p>
            </div>
          </Reveal>
          <Reveal delay={0.1} className="mt-10 block">
            <VideoShowcase src="/videos/user-manual.mp4" />
          </Reveal>
        </section>

        {/* A full example of the document */}
        <section className="px-5 py-6" aria-label="דוגמה">
          <SampleReport />
        </section>

        {/* Pricing */}
        <PricingSection />

        <Faq />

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
                אפשר לבחור מסלול, לפתוח חשבון, לשלם, ולמלא את דוח ההדרכה.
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
