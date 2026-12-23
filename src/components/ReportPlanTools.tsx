"use client";

import { useEffect, useMemo, useState } from "react";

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
  onOpenReport,
  onUseKindergarten,
  onContinueLastVisit,
  onDeleteReport,
  onBrandLogo,
}: {
  features: PlanFeatures;
  reports: SavedReport[];
  brandLogo: string | null;
  onOpenReport: (report: SavedReport) => void;
  onUseKindergarten: (profile: KindergartenProfile) => void;
  onContinueLastVisit: () => void;
  onDeleteReport: (id: string) => void;
  onBrandLogo: (logo: string | null) => void;
}) {
  const [brandError, setBrandError] = useState("");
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

  async function uploadLogo(file: File | undefined) {
    setBrandError("");
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setBrandError("אפשר להעלות רק קובץ תמונה");
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const logo = String(reader.result ?? "");
      const res = await fetch("/api/account/brand", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ logo }),
      });
      const json = (await res.json()) as { error?: string; brandLogo?: string | null };
      if (!res.ok) {
        setBrandError(json.error || "שמירת הלוגו נכשלה");
        return;
      }
      onBrandLogo(json.brandLogo ?? null);
    };
    reader.readAsDataURL(file);
  }

  async function clearLogo() {
    const res = await fetch("/api/account/brand", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ logo: "" }),
    });
    if (res.ok) onBrandLogo(null);
  }

  if (!features.canSaveHistory) {
    return (
      <div className="mb-6 rounded-2xl border border-violet-100 bg-violet-50 px-4 py-3 text-sm text-violet-950">
        במסלול הבסיסי אפשר למלא דוח, להפיק PDF ולשתף בוואטסאפ. היסטוריה, שמירה
        בענן, מעונות שמורים, המשך מביקור קודם ומיתוג אישי כלולים במסלול מקצועי ובמסלול ארגוני.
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
        <div>
          <label className="block text-sm font-semibold text-slate-800">
            מיתוג אישי על הדוח
            <input
              type="file"
              accept="image/*"
              className="mt-1.5 block w-full text-sm"
              onChange={(e) => uploadLogo(e.target.files?.[0])}
            />
          </label>
          {brandLogo ? (
            <div className="mt-2 flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={brandLogo} alt="לוגו אישי" className="h-12 w-auto rounded-lg bg-white p-1" />
              <button
                type="button"
                onClick={clearLogo}
                className="text-sm font-semibold text-violet-800 hover:underline"
              >
                הסרת לוגו
              </button>
            </div>
          ) : null}
          {brandError ? (
            <p role="alert" className="mt-2 text-sm font-semibold text-rose-800">
              {brandError}
            </p>
          ) : null}
        </div>
      ) : null}

      <div>
        <h2 className="text-lg font-extrabold text-slate-900">היסטוריית דוחות</h2>
        {reports.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">עדיין אין דוחות שמורים.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {reports.map((report) => (
              <li
                key={report.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 ring-1 ring-slate-200"
              >
                <button
                  type="button"
                  onClick={() => onOpenReport(report)}
                  className="text-right text-sm font-semibold text-slate-800 hover:text-violet-800"
                >
                  {report.kindergarten_name || "מעון"} · {report.report_date || "בלי תאריך"}
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteReport(report.id)}
                  className="text-sm font-semibold text-rose-800 hover:underline"
                >
                  מחיקה
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
