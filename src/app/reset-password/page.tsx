import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import Background from "@/components/Background";
import Footer from "@/components/Footer";
import Logo from "@/components/Logo";
import ResetPasswordForm from "@/components/ResetPasswordForm";
import { getUser } from "@/lib/supabase/user";

export const metadata: Metadata = {
  title: "סיסמה חדשה",
  robots: { index: false, follow: false },
};

export default async function ResetPasswordPage() {
  const user = await getUser();
  if (!user) redirect("/forgot-password?reason=expired");

  return (
    <>
      <Background />
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
        <Link href="/" aria-label="דוח הדרכה, דף הבית">
          <Logo />
        </Link>
      </header>
      <main id="main" tabIndex={-1} className="flex-1">
        <div className="mx-auto flex max-w-md flex-col items-center px-5 py-14">
          <div className="w-full rounded-[2rem] border border-white/80 bg-white/85 p-8 shadow-2xl shadow-violet-900/10 backdrop-blur">
            <h1 className="text-center text-2xl font-extrabold text-slate-900">
              בחירת סיסמה חדשה
            </h1>
            <p className="mt-2 text-center text-sm text-slate-700">
              אחרי השמירה אפשר להמשיך לחשבון ולבדוק את סטטוס המנוי.
            </p>
            <ResetPasswordForm />
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
