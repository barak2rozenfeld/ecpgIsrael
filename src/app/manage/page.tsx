import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import Background from "@/components/Background";
import Footer from "@/components/Footer";
import Logo from "@/components/Logo";
import AdminDashboard from "@/components/AdminDashboard";
import { getAdminUser } from "@/lib/admin";
import { getUser } from "@/lib/supabase/user";

export const metadata: Metadata = {
  title: "ניהול",
  robots: { index: false, follow: false },
};

export default async function ManagePage() {
  const user = await getUser();
  if (!user) redirect("/login?next=/manage");

  const admin = await getAdminUser();

  return (
    <>
      <Background />
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
        <Link href="/" aria-label="דוח הדרכה — דף הבית">
          <Logo />
        </Link>
        <form action="/auth/signout" method="post">
          <button
            type="submit"
            className="rounded-full border border-violet-200 bg-white/70 px-4 py-2 text-sm font-semibold text-violet-800"
          >
            יציאה
          </button>
        </form>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-5 py-8">
        <h1 className="text-3xl font-extrabold text-slate-900">ניהול האתר</h1>
        <p className="mt-2 text-slate-700">
          כאן אפשר לראות משתמשים, הרשמות ומחיקות, וליצור קופונים עם הגבלות.
        </p>
        <div className="mt-8">
          {admin ? (
            <AdminDashboard />
          ) : (
            <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 font-semibold text-rose-800">
              החשבון הזה אינו מורשה לניהול.
            </p>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
