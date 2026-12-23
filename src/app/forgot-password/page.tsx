import type { Metadata } from "next";
import Link from "next/link";
import Background from "@/components/Background";
import Footer from "@/components/Footer";
import ForgotPasswordForm from "@/components/ForgotPasswordForm";
import Logo from "@/components/Logo";

export const metadata: Metadata = { title: "שחזור סיסמה" };

export default function ForgotPasswordPage() {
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
              שכחתי סיסמה
            </h1>
            <p className="mt-2 text-center text-sm text-slate-700">
              אפשר להזין את האימייל של החשבון, ואז יישלח קישור לבחירת סיסמה חדשה.
            </p>
            <ForgotPasswordForm />
            <p className="mt-6 text-center text-sm text-slate-700">
              <Link
                href="/login"
                className="font-semibold text-violet-800 underline-offset-2 hover:underline"
              >
                חזרה להתחברות
              </Link>
            </p>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
