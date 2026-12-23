import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Background from "@/components/Background";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import AdminDashboard from "@/components/AdminDashboard";
import AdminOrgPanel from "@/components/AdminOrgPanel";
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
      <Navbar />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-5 py-8">
        <h1 className="text-3xl font-extrabold text-slate-900">ניהול האתר</h1>
        <p className="mt-2 text-slate-700">
          כאן אפשר לראות משתמשים, הרשמות ומחיקות, את כל קודי הקופון, וליצור קופונים עם הגבלות ולפתוח ארגונים.
        </p>
        <div className="mt-8">
          {admin ? (
            <div className="space-y-8">
              <AdminOrgPanel />
              <AdminDashboard />
            </div>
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
