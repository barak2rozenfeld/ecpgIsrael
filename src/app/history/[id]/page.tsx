import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Background from "@/components/Background";
import Footer from "@/components/Footer";
import HistoryReportView from "@/components/HistoryReportView";
import Navbar from "@/components/Navbar";
import type { SavedReport } from "@/components/ReportPlanTools";
import { getPlanFeatures } from "@/lib/plan-access";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/supabase/user";

export const metadata: Metadata = {
  title: "צפייה בדוח",
  robots: { index: false, follow: false },
};

export default async function HistoryReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getUser();
  if (!user) redirect("/login?next=/history");

  const features = await getPlanFeatures();
  if (!features.canAccessHistory) redirect("/history");

  const { id } = await params;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reports")
    .select("id, kindergarten_name, instructor_name, report_date, created_at, updated_at, data")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  // 22P02 is an address that is not a report id at all. Any other error is a
  // failed load, and must not be shown as a report that does not exist.
  if (error && error.code !== "22P02") {
    console.error("report load failed", error.message);
    return (
      <>
        <Background />
        <Navbar />
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-3xl flex-1 px-5 py-16">
          <p role="alert" className="rounded-2xl bg-rose-50 px-5 py-6 font-semibold text-rose-800">
            לא הצלחנו לטעון את הדוח כרגע. הדוח לא נמחק. אפשר לרענן את העמוד.
          </p>
        </main>
        <Footer />
      </>
    );
  }
  if (!data) notFound();

  return (
    <>
      <Background />
      <Navbar />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-5xl flex-1 px-5 py-10">
        <h1 className="text-3xl font-extrabold text-slate-900">צפייה בדוח</h1>
        <p className="mt-2 text-slate-700">
          כאן אפשר לראות את הדוח כפי שנשמר, לשלוח אותו בוואטסאפ או במייל, להוריד אותו כקובץ PDF או Word, או להדפיס, בלי לערוך.
        </p>
        <div className="mt-8">
          <HistoryReportView report={data as SavedReport} />
        </div>
      </main>
      <Footer />
    </>
  );
}
