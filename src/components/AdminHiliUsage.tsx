"use client";

import { useEffect, useState } from "react";

type Usage = {
  configured: boolean;
  available: boolean;
  providerReason: string | null;
  schemaReady: boolean;
  monthRequests: number;
  monthRecordings: number;
  monthAudioMinutes: number;
  monthDrafts: number;
  estimatedCostAgorot: number;
  siteReportsLimit: number;
  siteReportsRemaining: number;
  alertPercent: number;
  nearLimit: boolean;
  quotaError: boolean;
  lastError: string | null;
  updatedAt: string;
  accountReportsLimit: number;
  maxAudioSeconds: number;
};

export default function AdminHiliUsage() {
  const [data, setData] = useState<Usage | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/hili-usage")
      .then(async (res) => {
        const json = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setError(json.error || "לא ניתן לטעון את שימוש הילי");
          return;
        }
        setData(json);
      })
      .catch(() => {
        if (!cancelled) setError("לא ניתן לטעון את שימוש הילי");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return (
      <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 font-semibold text-rose-800">
        {error}
      </p>
    );
  }

  if (!data) {
    return <p role="status">טעינה</p>;
  }

  return (
    <section className="rounded-[2rem] border border-white/80 bg-white/85 p-6 shadow-xl shadow-violet-900/5">
      <h2 className="text-xl font-extrabold text-slate-900">שימוש הילי הבוטית</h2>
      <p className="mt-2 text-sm text-slate-700">
        התקרה לחשבון היא זמנית: עד {data.accountReportsLimit} דוחות בחודש, והקלטה עד{" "}
        {Math.round(data.maxAudioSeconds / 60)} דקות.
      </p>
      {!data.schemaReady ? (
        <p role="status" className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
          טבלת שימוש הילי עדיין לא זמינה במסד.
        </p>
      ) : null}
      <dl className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-2xl bg-violet-50 px-4 py-3">
          <dt className="text-sm font-semibold text-violet-800">מפתח הספק</dt>
          <dd className="mt-1 font-bold text-slate-900">
            {data.configured ? (data.available ? "מוגדר וזמין" : "מוגדר, הספק לא זמין") : "חסר"}
          </dd>
        </div>
        <div className="rounded-2xl bg-violet-50 px-4 py-3">
          <dt className="text-sm font-semibold text-violet-800">בקשות החודש</dt>
          <dd className="mt-1 font-bold text-slate-900">{data.monthRequests}</dd>
        </div>
        <div className="rounded-2xl bg-violet-50 px-4 py-3">
          <dt className="text-sm font-semibold text-violet-800">הקלטות החודש</dt>
          <dd className="mt-1 font-bold text-slate-900">{data.monthRecordings}</dd>
        </div>
        <div className="rounded-2xl bg-violet-50 px-4 py-3">
          <dt className="text-sm font-semibold text-violet-800">דקות תמלול משוערות</dt>
          <dd className="mt-1 font-bold text-slate-900">{data.monthAudioMinutes}</dd>
        </div>
        <div className="rounded-2xl bg-violet-50 px-4 py-3">
          <dt className="text-sm font-semibold text-violet-800">טיוטות החודש</dt>
          <dd className="mt-1 font-bold text-slate-900">{data.monthDrafts}</dd>
        </div>
        <div className="rounded-2xl bg-violet-50 px-4 py-3">
          <dt className="text-sm font-semibold text-violet-800">נשאר מתקרת האתר</dt>
          <dd className="mt-1 font-bold text-slate-900">
            {data.siteReportsRemaining} מתוך {data.siteReportsLimit}
          </dd>
        </div>
        <div className="rounded-2xl bg-violet-50 px-4 py-3">
          <dt className="text-sm font-semibold text-violet-800">הערכת עלות החודש</dt>
          <dd className="mt-1 font-bold text-slate-900">{data.estimatedCostAgorot} אגורות</dd>
        </div>
      </dl>
      {data.nearLimit ? (
        <p role="status" className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
          השימוש מתקרב לתקרה החודשית של האתר, מעל {data.alertPercent} אחוז.
        </p>
      ) : null}
      {data.providerReason === "provider_quota" ? (
        <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
          הספק החזיר שגיאת מכסה. הילי לא עולה כאילו היא עובדת, והטופס הידני נשאר.
        </p>
      ) : null}
      {data.quotaError ? (
        <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
          הספק החזיר שגיאת מכסה החודש.
        </p>
      ) : null}
      <p className="mt-4 text-sm text-slate-600">
        עדכון אחרון: {new Date(data.updatedAt).toLocaleString("he-IL")}
      </p>
    </section>
  );
}
