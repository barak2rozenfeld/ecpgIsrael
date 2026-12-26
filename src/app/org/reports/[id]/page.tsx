import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import Background from "@/components/Background";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import ReportDocument, { UnapprovedPrintNote } from "@/components/ReportDocument";
import { getOrgMembership } from "@/lib/org";
import { HILI_REVIEW, reportToForm } from "@/lib/report-form";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { getUser } from "@/lib/supabase/user";

export const metadata: Metadata = {
  title: "דוח צוות",
  robots: { index: false, follow: false },
};

export default async function OrgReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getUser();
  if (!user) redirect("/login?next=/org");

  const membership = await getOrgMembership();
  if (!membership) redirect("/home");
  if (!isAdminConfigured()) redirect("/org");

  const { id } = await params;
  const admin = createAdminClient();
  const { data: report } = await admin
    .from("reports")
    .select("id, user_id, org_id, kindergarten_name, instructor_name, report_date, data")
    .eq("id", id)
    .maybeSingle();
  if (!report) redirect("/org");
  if (report.org_id !== membership.orgId) redirect("/org");
  if (membership.role !== "admin" && report.user_id !== user.id) redirect("/org");

  const form = reportToForm(report);
  const unapproved = form[HILI_REVIEW] === "1";

  return (
    <>
      <Background />
      <Navbar />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-5xl flex-1 px-5 py-8">
        <h1 className="text-3xl font-extrabold text-slate-900">דוח צוות</h1>
        <p className="mt-2 text-slate-700">תצוגת קריאה של דוח שנשמר בארגון.</p>
        {unapproved ? (
          <>
            <p className="mt-4 rounded-xl border border-amber-500 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950">
              זו טיוטה. הילי מילאה חלק מהדוח, והטקסט עדיין לא אושר. אפשר לקרוא אותה כאן, ואפשר להדפיס רק אחרי האישור.
            </p>
            <div id="report-print-root" className="hidden print:block">
              <UnapprovedPrintNote />
            </div>
          </>
        ) : null}
        <div id={unapproved ? undefined : "report-print-root"} className="mt-8 overflow-x-auto rounded-[2rem] border border-white/80 bg-white/85 p-4 shadow-xl shadow-violet-900/5">
          <ReportDocument form={form} />
        </div>
        <p className="mt-8">
          <Link
            href="/org"
            className="text-sm font-semibold text-violet-800 underline-offset-2 hover:underline"
          >
            חזרה ללוח הבקרה
          </Link>
        </p>
      </main>
      <Footer />
    </>
  );
}
