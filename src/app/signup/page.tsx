import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import Background from "@/components/Background";
import Footer from "@/components/Footer";
import JoinForm from "@/components/JoinForm";
import Logo from "@/components/Logo";
import VideoShowcase from "@/components/VideoShowcase";
import { buyablePlan } from "@/lib/plan-choice";
import { getUser } from "@/lib/supabase/user";

export const metadata: Metadata = {
  title: "הרשמה או כניסה",
  description: "פתיחת חשבון או כניסה לדוח הדרכה עם קוד לאימייל.",
  alternates: { canonical: "/signup" },
};

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string }>;
}) {
  const plan = buyablePlan((await searchParams).plan);
  const target = plan ? `/checkout?plan=${plan.id}` : "/home";
  if (await getUser()) redirect(target);

  return (
    <>
      <Background />
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
        <Link href="/" aria-label="דוח הדרכה, דף הבית">
          <Logo />
        </Link>
      </header>
      <main id="main" tabIndex={-1} className="flex-1">
        <JoinForm target={target} planName={plan?.name} planPrice={plan?.price} />
        {plan ? (
          <p className="pb-6 text-center text-sm">
            <Link href="/prices" className="font-semibold text-violet-800 underline underline-offset-2">
              בחירת מסלול אחר
            </Link>
          </p>
        ) : null}

        <details className="mx-auto mb-16 max-w-md rounded-3xl border border-violet-100 bg-white/90 p-5 text-center shadow-lg">
          <summary className="cursor-pointer text-base font-bold text-violet-800">
            לא בטוחים איך נרשמים? צפייה בסרטון קצר
          </summary>
          <p className="mt-2 text-sm text-slate-600">
            שלבי ההרשמה מהתחלה ועד פתיחת החשבון, כולל אימות האימייל והתשלום.
          </p>
          <div className="mt-4">
            <VideoShowcase src="/videos/registration.mp4" />
          </div>
        </details>
      </main>
      <Footer />
    </>
  );
}
