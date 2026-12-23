"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

export type PlanFeatures = {
  plan: "basic" | "guide" | "org" | "admin" | "none";
  isAdmin: boolean;
  isOrgAdmin?: boolean;
  orgName?: string | null;
  canSaveHistory: boolean;
  canUseSavedKindergartens: boolean;
  canContinueLastVisit: boolean;
  canBrandReport: boolean;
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

type KindergartenProfile = {
  name: string;
  lastReportId: string;
  kindergartenSymbol: string;
  authority: string;
};

export default function ReportPlanTools({
  features,
  reports,
  brandLogo,
  kindergartenName,
  currentReportId,
  onUseKindergarten,
  onContinueLastVisit,
}: {
  features: PlanFeatures;
  reports: SavedReport[];
  brandLogo: string | null;
  kindergartenName: string;
  currentReportId: string | null;
  onUseKindergarten: (profile: KindergartenProfile) => void;
  onContinueLastVisit: () => void;
}) {
  const [savedKindergartens, setSavedKindergartens] = useState<
    { name: string; kindergartenSymbol: string; authority: string }[]
  >([]);

  useEffect(() => {
    if (!features.canUseSavedKindergartens) {
      setSavedKindergartens([]);
      return;
    }
    fetch("/api/kindergartens")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          json: {
            kindergartens?: {
              name: string;
              kindergartenSymbol: string;
              authority: string;
            }[];
          } | null
        ) => {
          setSavedKindergartens(json?.kindergartens ?? []);
        }
      )
      .catch(() => setSavedKindergartens([]));
  }, [features.canUseSavedKindergartens, reports]);

  const kindergartens = useMemo(() => {
    const lastByName = new Map<string, SavedReport>();
    for (const report of reports) {
      const name = report.kindergarten_name.trim();
      if (!name || lastByName.has(name.toLowerCase())) continue;
      lastByName.set(name.toLowerCase(), report);
    }
    const source =
      savedKindergartens.length > 0
        ? savedKindergartens
        : [...lastByName.values()].map((report) => ({
            name: report.kindergarten_name.trim(),
            kindergartenSymbol: report.data.kindergartenSymbol ?? "",
            authority: report.data.authority ?? "",
          }));
    return source.map((profile) => ({
      name: profile.name,
      lastReportId: lastByName.get(profile.name.toLowerCase())?.id ?? "",
      kindergartenSymbol: profile.kindergartenSymbol,
      authority: profile.authority,
    }));
  }, [reports, savedKindergartens]);

  const kindergartenReports = useMemo(() => {
    const name = kindergartenName.trim().toLowerCase();
    if (!name) return [];
    return reports.filter((report) => {
      if (currentReportId && report.id === currentReportId) return false;
      return report.kindergarten_name.trim().toLowerCase() === name;
    });
  }, [reports, kindergartenName, currentReportId]);

  if (!features.canSaveHistory) {
    return (
      <div className="mb-6 rounded-2xl border border-violet-100 bg-violet-50 px-4 py-3 text-sm text-violet-950">
        במסלול הבסיסי אפשר למלא דוח, להפיק PDF ולשתף בוואטסאפ. שמירה אוטומטית,
        הדוחות שלי, מעונות שמורים, המשך מביקור קודם ומיתוג אישי כלולים במסלול מקצועי ובמסלול ארגוני.
      </div>
    );
  }

  return (
    <div className="mb-6 space-y-4">
      <div className="flex flex-wrap gap-3">
        {features.canContinueLastVisit && reports[0] ? (
          <button
            type="button"
            onClick={onContinueLastVisit}
            className="rounded-full border border-violet-200 bg-white px-4 py-2 text-sm font-semibold text-violet-800 hover:bg-violet-50"
          >
            המשך מהביקור הקודם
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

      {features.canUseSavedKindergartens && kindergartens.length > 0 ? (
        <div>
          <p className="text-sm font-semibold text-slate-800">מעונות שמורים</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {kindergartens.map((profile) => (
              <button
                key={profile.name}
                type="button"
                onClick={() => onUseKindergarten(profile)}
                className="rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-slate-800 ring-1 ring-violet-200 hover:bg-violet-50"
              >
                {profile.name}
              </button>
            ))}
          </div>
        </div>
      ) : null}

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
