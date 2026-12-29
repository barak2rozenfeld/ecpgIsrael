import type { Metadata } from "next";
import Link from "next/link";
import Background from "@/components/Background";
import Footer from "@/components/Footer";
import HistoryReportList from "@/components/HistoryReportList";
import Navbar from "@/components/Navbar";
import type { SavedReport } from "@/components/ReportPlanTools";
import { getPlanFeatures } from "@/lib/plan-access";
import { reportToForm } from "@/lib/report-form";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { getUser } from "@/lib/supabase/user";

export const metadata: Metadata = {
  title: "הדוחות שלי",
  robots: { index: false, follow: false },
};

export default async function HistoryPage() {
  const features = await getPlanFeatures();

  if (!features.canAccessHistory) {
    return (
      <>
        <Background />
        <Navbar />
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-3xl flex-1 px-5 py-16">
          <div className="rounded-[2rem] border border-white/80 bg-white/85 p-8 shadow-xl shadow-violet-900/5">
            <h1 className="text-3xl font-extrabold text-slate-900">הדוחות שלי</h1>
            <p className="mt-3 text-slate-700">
              במסלול הבסיסי אפשר למלא דוח, להוריד PDF או Word ולשלוח בוואטסאפ או במייל. שמירה
              אוטומטית והדוחות שלי כלולים במסלול מקצועי ובמסלול ארגוני.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/report"
                className="rounded-full gradient-bg px-6 py-3 text-base font-bold text-white shadow-lg shadow-violet-500/30"
              >
                למילוי דוח
              </Link>
              <Link
                href="/prices"
                className="rounded-full border border-violet-200 bg-white px-6 py-3 text-base font-semibold text-violet-800"
              >
                למסלולים
              </Link>
            </div>
          </div>
        </main>
        <Footer />
      </>
    );
  }

  let reports: SavedReport[] = [];
  let loadFailed = false;
  if (isSupabaseConfigured) {
    const user = await getUser();
    const supabase = await createClient();
    const { data, error } = await fetchAll((from, to) =>
      supabase
        .from("reports")
        .select("id, kindergarten_name, instructor_name, report_date, created_at, updated_at, data")
        .eq("user_id", user?.id ?? "")
        .order("created_at", { ascending: false })
        .range(from, to)
    );
    if (error) {
      console.error("history load failed", error.message);
      loadFailed = true;
    }
    reports = data.map((report) => {
      const form = reportToForm(report);
      return {
        ...(report as SavedReport),
        kindergarten_name: form.kindergartenName,
        instructor_name: form.instructorName,
        report_date: form.reportDate,
        data: form,
      };
    });
  }

  return (
    <>
      <Background />
      <Navbar />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-3xl flex-1 px-5 py-16">
        <div className="rounded-[2rem] border border-white/80 bg-white/85 p-8 shadow-xl shadow-violet-900/5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-3xl font-extrabold text-slate-900">הדוחות שלי</h1>
              <p className="mt-3 text-slate-700">
                {features.canSaveHistory
                  ? "כאן מופיעים הדוחות שנשמרו באתר. אפשר לסנן, לצפות בדוח, לשלוח בוואטסאפ או במייל, להוריד PDF או Word, למלא דוח דומה או למחוק."
                  : "כאן מופיעים דוחות שנשמרו קודם. אפשר לצפות, להוריד PDF או Word, או למחוק. שמירת דוחות חדשים כלולה במסלול מקצועי ובמסלול ארגוני."}
              </p>
            </div>
            <Link
              href="/report"
              className="rounded-full gradient-bg px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-violet-500/30"
            >
              מילוי דוח חדש
            </Link>
          </div>
          {loadFailed ? (
            <p role="alert" className="mt-8 rounded-2xl bg-rose-50 px-5 py-6 font-semibold text-rose-800">
              לא הצלחנו לטעון את הדוחות כרגע. הדוחות לא נמחקו. אפשר לרענן את העמוד.
            </p>
          ) : (
            <HistoryReportList reports={reports} />
          )}
          <p className="mt-8">
            <Link
              href="/home"
              className="text-sm font-semibold text-violet-800 underline-offset-2 hover:underline"
            >
              חזרה לאזור שלי
            </Link>
          </p>
        </div>
      </main>
      <Footer />
    </>
  );
}
