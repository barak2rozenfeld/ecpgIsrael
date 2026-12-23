import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import Background from "@/components/Background";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import { getOrgMembership } from "@/lib/org";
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
    .select("id, user_id, kindergarten_name, instructor_name, report_date, data")
    .eq("id", id)
    .maybeSingle();
  if (!report) redirect("/org");

  const { data: owner } = await admin
    .from("profiles")
    .select("org_id")
    .eq("id", report.user_id)
    .maybeSingle();
  if (owner?.org_id !== membership.orgId) redirect("/org");
  if (membership.role !== "admin" && report.user_id !== user.id) redirect("/org");

  const data = (report.data ?? {}) as Record<string, string>;
  const fields = [
    ["מעון", report.kindergarten_name],
    ["סמל מעון", data.kindergartenSymbol],
    ["רשות", data.authority],
    ["תאריך", report.report_date],
    ["מילוי הדוח", report.instructor_name],
    ["הערות", data.notes],
  ];

  return (
    <>
      <Background />
      <Navbar />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-3xl flex-1 px-5 py-8">
        <h1 className="text-3xl font-extrabold text-slate-900">דוח צוות</h1>
        <p className="mt-2 text-slate-700">תצוגת קריאה של דוח שנשמר בארגון.</p>
        <dl className="mt-8 space-y-4 rounded-[2rem] border border-white/80 bg-white/85 p-6 shadow-xl shadow-violet-900/5">
          {fields.map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm font-semibold text-violet-800">{label}</dt>
              <dd className="mt-1 whitespace-pre-wrap text-slate-800">{value || "אין"}</dd>
            </div>
          ))}
        </dl>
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
