import type { Metadata } from "next";
import Link from "next/link";
import Background from "@/components/Background";
import Logo from "@/components/Logo";
import { Suspense } from "react";
import AuthForm from "@/components/AuthForm";
import Footer from "@/components/Footer";
import SignupCouponNote from "@/components/SignupCouponNote";

export const metadata: Metadata = { title: "הרשמה" };

export default function SignupPage() {
  return (
    <>
      <Background />
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
        <Link href="/" aria-label="דוח הדרכה, דף הבית">
          <Logo />
        </Link>
      </header>
      <main id="main" tabIndex={-1} className="flex-1">
        <Suspense fallback={null}>
          <SignupCouponNote />
        </Suspense>
        <p className="mx-auto mb-2 max-w-md px-5 text-center text-sm text-slate-700">
          אחרי תשלום אפשר להירשם עם אותו אימייל. אם התקבלה הזמנה לארגון, אפשר להירשם עם האימייל שהוזמן.{" "}
          <Link href="/prices" className="font-semibold text-violet-800 underline-offset-2 hover:underline">
            לבחירת מסלול במחירון
          </Link>
          .
        </p>
        <AuthForm mode="signup" />
      </main>
      <Footer />
    </>
  );
}
