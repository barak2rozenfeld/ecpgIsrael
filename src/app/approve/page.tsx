import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import ApproveTerms from "@/components/ApproveTerms";
import Background from "@/components/Background";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import { safeNextPath } from "@/lib/after-login";
import { hasLegalApproval } from "@/lib/legal-consent";
import { getUser } from "@/lib/supabase/user";

export const metadata: Metadata = {
  title: "אישור התנאים",
  robots: { index: false, follow: false },
};

export default async function ApprovePage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  const nextPath = safeNextPath(typeof next === "string" ? next : null);
  const user = await getUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/approve?next=${encodeURIComponent(nextPath)}`)}`);
  }
  if (await hasLegalApproval(user.id)) redirect(nextPath);

  return (
    <>
      <Background />
      <Navbar />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-xl flex-1 px-5 py-16">
        <div className="rounded-[2rem] border border-white/80 bg-white/85 p-8 shadow-xl shadow-violet-900/5">
          <h1 className="text-3xl font-extrabold text-slate-900">אישור התנאים</h1>
          <p className="mt-3 leading-7 text-slate-700">
            בחשבון הזה עוד לא נרשם אישור לתנאי השימוש, למדיניות הפרטיות ולמדיניות ההחזרים. האישור נדרש פעם אחת,
            לפני מילוי דוח ולפני שימוש בהילי.
          </p>
          <ApproveTerms nextPath={nextPath} />
          <p className="mt-6 text-sm leading-6 text-slate-700">
            גם בלי אישור אפשר לפתוח דוחות שמורים, לבטל מנוי ולמחוק את החשבון{" "}
            <Link href="/home" className="font-semibold text-violet-800 underline underline-offset-2">
              באזור שלי
            </Link>
            .
          </p>
        </div>
      </main>
      <Footer />
    </>
  );
}
