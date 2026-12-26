import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import Background from "@/components/Background";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import OrgDashboard from "@/components/OrgDashboard";
import { hasLegalApproval } from "@/lib/legal-consent";
import { getOrgMembership } from "@/lib/org";
import { getUser } from "@/lib/supabase/user";

export const metadata: Metadata = {
  title: "לוח בקרה ארגוני",
  robots: { index: false, follow: false },
};

export default async function OrgPage() {
  const user = await getUser();
  if (!user) redirect("/login?next=/org");

  const membership = await getOrgMembership();
  if (!membership) redirect("/home");
  if (!(await hasLegalApproval(user.id))) redirect("/approve?next=/org");

  return (
    <>
      <Background />
      <Navbar />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-5 py-8">
        <h1 className="text-3xl font-extrabold text-slate-900">לוח בקרה ארגוני</h1>
        <p className="mt-2 text-slate-700">
          כאן רואים את צוות הארגון, את ההרשאות ואת הדוחות שנשמרו.
        </p>
        <div className="mt-8">
          <OrgDashboard />
        </div>
        <p className="mt-8">
          <Link
            href="/home"
            className="text-sm font-semibold text-violet-800 underline-offset-2 hover:underline"
          >
            חזרה לאזור שלי
          </Link>
        </p>
      </main>
      <Footer />
    </>
  );
}
