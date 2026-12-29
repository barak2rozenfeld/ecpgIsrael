"use client";

import { useMemo } from "react";
import Link from "next/link";
import { sameKindergarten } from "@/lib/report-form";

export type PlanFeatures = {
  plan: "basic" | "guide" | "org" | "admin" | "none";
  isAdmin: boolean;
  isOrgAdmin?: boolean;
  orgName?: string | null;
  canSaveHistory: boolean;
  canAccessHistory?: boolean;
  canUseSavedKindergartens: boolean;
  canContinueLastVisit: boolean;
  canBrandReport: boolean;
  canUseHili?: boolean;
  brandLogo: string | null;
};

export type SavedReport = {
  id: string;
  kindergarten_name: string;
  instructor_name: string;
  report_date: string;
  created_at: string;
  updated_at: string;
  data: Record<string, string>;
};

export default function ReportPlanTools({
  features,
  reports,
  brandLogo,
  kindergartenName,
  currentReportId,
  onContinueLastVisit,
}: {
  features: PlanFeatures;
  reports: SavedReport[];
  brandLogo: string | null;
  kindergartenName: string;
  currentReportId: string | null;
  onContinueLastVisit: (report: SavedReport) => void;
}) {
  const kindergartenReports = useMemo(
    () =>
      reports.filter(
        (report) =>
          report.id !== currentReportId &&
          sameKindergarten(report.kindergarten_name, kindergartenName)
      ),
    [reports, kindergartenName, currentReportId]
  );

  // A saved report continues only from a visit that came before it.
  const openedAt = reports.find((report) => report.id === currentReportId)?.created_at;
  const previousVisit = kindergartenReports.find(
    (report) => !openedAt || report.created_at < openedAt
  );

  if (!features.canSaveHistory) {
    return (
      <div className="mb-6 rounded-2xl border border-violet-100 bg-violet-50 px-4 py-3 text-sm text-violet-950">
        במסלול הבסיסי אפשר למלא דוח, להוריד PDF או Word ולשלוח בוואטסאפ או במייל. שמירה אוטומטית,
        הדוחות שלי, בחירת מעון קיים, המשך מביקור קודם ומיתוג אישי כלולים במסלול מקצועי ובמסלול ארגוני.
      </div>
    );
  }

  return (
    <div className="mb-6 space-y-4">
      <div className="flex flex-wrap gap-3">
        {features.canContinueLastVisit && previousVisit ? (
          <button
            type="button"
            onClick={() => onContinueLastVisit(previousVisit)}
            className="rounded-full border border-violet-200 bg-white px-4 py-2 text-sm font-semibold text-violet-800 hover:bg-violet-50"
          >
            המשך מהביקור הקודם במעון
            {previousVisit.report_date ? `, ${previousVisit.report_date}` : ""}
          </button>
        ) : null}
        {features.isAdmin ? (
          <a
            href="/manage"
            className="rounded-full border border-violet-200 bg-white px-4 py-2 text-sm font-semibold text-violet-800 hover:bg-violet-50"
          >
            ניהול האתר
          </a>
        ) : null}
      </div>

      {features.canBrandReport ? (
        <p className="text-sm text-slate-700">
          {brandLogo
            ? "המיתוג האישי מופיע בראש הדוח."
            : "אפשר להוסיף מיתוג אישי באזור שלי. הלוגו יופיע בראש הדוח."}{" "}
          <Link
            href="/home#brand"
            className="font-semibold text-violet-800 underline-offset-2 hover:underline"
          >
            {brandLogo ? "לעדכון המיתוג" : "להוספת מיתוג אישי"}
          </Link>
        </p>
      ) : null}

      {kindergartenName.trim() ? (
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            דוחות קודמים במעון זה
          </h2>
          {kindergartenReports.length === 0 ? (
            <p className="mt-2 text-sm text-slate-600">
              עדיין אין דוחות קודמים במעון זה.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {kindergartenReports.map((report) => (
                <li
                  key={report.id}
                  className="rounded-xl bg-white px-3 py-2 ring-1 ring-slate-200"
                >
                  <a
                    href={`/history/${encodeURIComponent(report.id)}`}
                    className="text-right text-sm font-semibold text-slate-800 hover:text-violet-800"
                  >
                    {report.kindergarten_name || "מעון"} · {report.report_date || "בלי תאריך"}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
