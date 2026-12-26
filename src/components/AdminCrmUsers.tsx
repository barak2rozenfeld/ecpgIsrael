"use client";

import { useMemo, useState } from "react";
import { crmKindLabel, type CrmKind } from "@/lib/crm-labels";

export type AdminCrmUser = {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  crm_kind: CrmKind;
  crm_kind_override: string;
  crm_note: string;
  tier: string;
  created_at: string;
  last_sign_in_at: string | null;
  terms_accepted?: boolean;
  marketing_opt_in?: boolean;
  consent_at?: string | null;
  unsubscribe_path?: string;
};

function formatDate(value: string | null) {
  if (!value) return "אין";
  return new Date(value).toLocaleString("he-IL");
}

export default function AdminCrmUsers({
  users,
  crmReady,
  onReload,
}: {
  users: AdminCrmUser[];
  crmReady: boolean;
  onReload: () => Promise<void>;
}) {
  const [query, setQuery] = useState("");
  const [kindFilter, setKindFilter] = useState("all");
  const [planFilter, setPlanFilter] = useState("all");
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [drafts, setDrafts] = useState<Record<string, { kind: string; note: string; phone: string }>>(
    {}
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return users.filter((user) => {
      if (kindFilter !== "all" && user.crm_kind !== kindFilter) return false;
      if (planFilter !== "all" && user.tier !== planFilter) return false;
      if (!needle) return true;
      return [user.full_name, user.email, user.phone, user.crm_note]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [users, query, kindFilter, planFilter]);

  function draftFor(user: AdminCrmUser) {
    return (
      drafts[user.id] ?? {
        kind: user.crm_kind === "admin" ? "auto" : user.crm_kind_override || "auto",
        note: user.crm_note,
        phone: user.phone,
      }
    );
  }

  const [copiedId, setCopiedId] = useState("");

  // Every marketing email has to carry the removal link of its reader.
  async function copyUnsubscribe(user: AdminCrmUser) {
    const link = `${window.location.origin}${user.unsubscribe_path}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedId(user.id);
    } catch {
      window.prompt("קישור ההסרה", link);
    }
  }

  async function saveUser(user: AdminCrmUser) {
    const draft = draftFor(user);
    setBusyId(user.id);
    setError("");
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.id,
          kind: user.crm_kind === "admin" ? undefined : draft.kind,
          note: draft.note,
          phone: draft.phone,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "עדכון החשבון נכשל");
        return;
      }
      await onReload();
    } finally {
      setBusyId("");
    }
  }

  return (
    <section className="rounded-[2rem] border border-white/80 bg-white/85 p-6 shadow-xl shadow-violet-900/5">
      <h2 className="text-xl font-extrabold text-slate-900">משתמשים וקשר</h2>
      <p className="mt-2 text-sm text-slate-700">
        כאן רואים מי נרשם, האם זה חשבון בדיקה, משתמש אמיתי או מנהל, ופרטי שם וטלפון אם נמסרו.
      </p>

      {!crmReady ? (
        <p role="status" className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
          שדות הקשר עדיין לא הורצו במסד. יש להריץ את הקובץ supabase/fixes-1-12-0.sql ב־Supabase.
        </p>
      ) : null}

      {error ? (
        <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
          {error}
        </p>
      ) : null}

      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <label className="block text-sm font-semibold text-slate-800">
          חיפוש
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3"
            placeholder="שם, אימייל או טלפון"
          />
        </label>
        <label className="block text-sm font-semibold text-slate-800">
          סוג חשבון
          <select
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3"
          >
            <option value="all">הכול</option>
            <option value="real">משתמש אמיתי</option>
            <option value="tester">חשבון בדיקה</option>
            <option value="admin">מנהל האתר</option>
            <option value="internal">פנימי</option>
          </select>
        </label>
        <label className="block text-sm font-semibold text-slate-800">
          מסלול
          <select
            value={planFilter}
            onChange={(e) => setPlanFilter(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3"
          >
            <option value="all">הכול</option>
            <option value="אין מנוי">אין מנוי</option>
            <option value="בסיסי">בסיסי</option>
            <option value="מקצועי">מקצועי</option>
            <option value="ארגוני">ארגוני</option>
            <option value="ניהול">ניהול</option>
          </select>
        </label>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="min-w-full text-right text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-slate-600">
              <th scope="col" className="px-3 py-2">שם</th>
              <th scope="col" className="px-3 py-2">טלפון</th>
              <th scope="col" className="px-3 py-2">אימייל</th>
              <th scope="col" className="px-3 py-2">סוג</th>
              <th scope="col" className="px-3 py-2">מסלול</th>
              <th scope="col" className="px-3 py-2">תאריך הרשמה</th>
              <th scope="col" className="px-3 py-2">דיוור שיווקי</th>
              <th scope="col" className="px-3 py-2">כניסה אחרונה</th>
              <th scope="col" className="px-3 py-2">כרטיס קשר</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td className="px-3 py-4 text-slate-600" colSpan={9}>
                  אין משתמשים שמתאימים לחיפוש.
                </td>
              </tr>
            ) : null}
            {filtered.map((user) => {
              const draft = draftFor(user);
              return (
                <tr key={user.id} className="border-b border-slate-100 align-top">
                  <td className="px-3 py-3">{user.full_name || "אין"}</td>
                  <td className="px-3 py-3" dir="ltr">
                    {user.phone || "אין"}
                  </td>
                  <td className="px-3 py-3" dir="ltr">
                    {user.email}
                  </td>
                  <td className="px-3 py-3">{crmKindLabel(user.crm_kind)}</td>
                  <td className="px-3 py-3">{user.tier || "אין מנוי"}</td>
                  <td className="px-3 py-3">{formatDate(user.created_at)}</td>
                  <td className="px-3 py-3">
                    {user.consent_at
                      ? user.marketing_opt_in
                        ? "יש הסכמה"
                        : "אין הסכמה"
                      : "אין רשומה"}
                    {user.unsubscribe_path ? (
                      <button
                        type="button"
                        onClick={() => copyUnsubscribe(user)}
                        className="mt-1 block min-h-6 font-semibold text-violet-800 underline"
                      >
                        {copiedId === user.id ? "הקישור הועתק" : "העתקת קישור הסרה"}
                      </button>
                    ) : null}
                  </td>
                  <td className="px-3 py-3">{formatDate(user.last_sign_in_at)}</td>
                  <td className="px-3 py-3">
                    <div className="grid min-w-56 gap-2">
                      {user.crm_kind === "admin" ? (
                        <p className="text-slate-600">מנהל האתר נקבע לפי אימייל הניהול.</p>
                      ) : (
                        <select
                          value={draft.kind}
                          onChange={(e) =>
                            setDrafts((current) => ({
                              ...current,
                              [user.id]: { ...draft, kind: e.target.value },
                            }))
                          }
                          className="w-full rounded-lg border border-slate-300 px-2 py-2"
                          aria-label={`סוג החשבון של ${user.full_name || user.email}`}
                        >
                          <option value="auto">אוטומטי</option>
                          <option value="real">משתמש אמיתי</option>
                          <option value="tester">חשבון בדיקה</option>
                          <option value="internal">פנימי</option>
                        </select>
                      )}
                      <input
                        value={draft.phone}
                        onChange={(e) =>
                          setDrafts((current) => ({
                            ...current,
                            [user.id]: { ...draft, phone: e.target.value },
                          }))
                        }
                        className="w-full rounded-lg border border-slate-300 px-2 py-2"
                        dir="ltr"
                        placeholder="טלפון"
                        aria-label={`טלפון של ${user.full_name || user.email}`}
                      />
                      <textarea
                        value={draft.note}
                        onChange={(e) =>
                          setDrafts((current) => ({
                            ...current,
                            [user.id]: { ...draft, note: e.target.value },
                          }))
                        }
                        className="w-full rounded-lg border border-slate-300 px-2 py-2"
                        rows={2}
                        placeholder="הערה פנימית"
                        aria-label={`הערה פנימית על ${user.full_name || user.email}`}
                      />
                      <button
                        type="button"
                        onClick={() => saveUser(user)}
                        disabled={busyId === user.id}
                        className="font-semibold text-violet-800 hover:underline disabled:opacity-60"
                      >
                        {busyId === user.id ? "שמירה" : "שמירת הכרטיס"}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
