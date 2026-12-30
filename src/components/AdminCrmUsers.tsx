"use client";

import { Fragment, useMemo, useState } from "react";
import AdminPagination, { usePagination } from "@/components/AdminPagination";
import type { BillingState } from "@/lib/admin-billing";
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
  billing: BillingState;
  opened_checkout?: boolean;
  past_due: boolean;
  cancel_scheduled: boolean;
  created_at: string;
  last_sign_in_at: string | null;
  terms_accepted?: boolean;
  marketing_opt_in?: boolean;
  consent_at?: string | null;
  unsubscribe_path?: string;
};

export type UserFilters = {
  query: string;
  kind: string;
  plan: string;
  billing: string;
};

export const ALL_USERS: UserFilters = { query: "", kind: "all", plan: "all", billing: "all" };
export const DEFAULT_USERS: UserFilters = { query: "", kind: "all", plan: "all", billing: "paid" };

const BILLING_BADGES: Record<BillingState, { label: string; className: string }> = {
  paid: { label: "בתשלום", className: "bg-emerald-100 text-emerald-900" },
  demo: { label: "בדיקה, ללא תשלום", className: "bg-orange-100 text-orange-900" },
  org: { label: "דרך ארגון", className: "bg-sky-100 text-sky-900" },
  none: { label: "נרשם ולא שילם", className: "bg-amber-100 text-amber-900" },
  ended: { label: "המנוי לא פעיל", className: "bg-slate-200 text-slate-800" },
  admin: { label: "ניהול", className: "bg-violet-100 text-violet-900" },
};

const BILLING_VIEWS: [string, string][] = [
  ["paid", "בתשלום"],
  ["none", "נרשמו ולא שילמו"],
  ["ended", "מנוי לא פעיל"],
  ["org", "דרך ארגון"],
  ["demo", "בדיקה ללא תשלום"],
  ["all", "הכול"],
];

function unpaidStage(user: AdminCrmUser) {
  return user.opened_checkout ? "פתח קופה ולא שילם" : "לא הגיע לקופה";
}

function formatDate(value: string | null) {
  if (!value) return "אין";
  return new Date(value).toLocaleDateString("he-IL");
}

function formatDateTime(value: string | null) {
  if (!value) return "אין";
  return new Date(value).toLocaleString("he-IL");
}

const fieldClass = "mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5";

export default function AdminCrmUsers({
  users,
  crmReady,
  filters,
  onFiltersChange,
  onReload,
}: {
  users: AdminCrmUser[];
  crmReady: boolean;
  filters: UserFilters;
  onFiltersChange: (filters: UserFilters) => void;
  onReload: () => Promise<void>;
}) {
  const [openId, setOpenId] = useState("");
  const [busyId, setBusyId] = useState("");
  const [savedId, setSavedId] = useState("");
  const [copiedId, setCopiedId] = useState("");
  const [error, setError] = useState("");
  const [drafts, setDrafts] = useState<Record<string, { kind: string; note: string; phone: string }>>(
    {}
  );

  // Everything but the payment view, so each view button can show its count.
  const matching = useMemo(() => {
    const needle = filters.query.trim().toLowerCase();
    return users.filter((user) => {
      if (filters.kind !== "all" && user.crm_kind !== filters.kind) return false;
      if (filters.plan !== "all" && user.tier !== filters.plan) return false;
      if (!needle) return true;
      return [user.full_name, user.email, user.phone, user.crm_note]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [users, filters.query, filters.kind, filters.plan]);
  const filtered = useMemo(
    () =>
      filters.billing === "all"
        ? matching
        : matching.filter((user) => user.billing === filters.billing),
    [matching, filters.billing]
  );

  const { pageItems, ...pagination } = usePagination(filtered, JSON.stringify(filters));
  const isFiltered = JSON.stringify(filters) !== JSON.stringify(DEFAULT_USERS);

  function setFilter(key: keyof UserFilters, value: string) {
    onFiltersChange({ ...filters, [key]: value });
  }

  function draftFor(user: AdminCrmUser) {
    return (
      drafts[user.id] ?? {
        kind: user.crm_kind === "admin" ? "auto" : user.crm_kind_override || "auto",
        note: user.crm_note,
        phone: user.phone,
      }
    );
  }

  function setDraft(user: AdminCrmUser, patch: Partial<{ kind: string; note: string; phone: string }>) {
    setSavedId("");
    setDrafts((current) => ({ ...current, [user.id]: { ...draftFor(user), ...patch } }));
  }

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
    setSavedId("");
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
      setSavedId(user.id);
    } catch {
      setError("עדכון החשבון נכשל");
    } finally {
      setBusyId("");
    }
  }

  return (
    <section className="rounded-3xl border border-white/80 bg-white/90 p-5 shadow-xl shadow-violet-900/5 sm:p-6">
      <h2 className="text-xl font-extrabold text-slate-900">משתמשים וקשר</h2>
      <p className="mt-1 text-sm text-slate-700">
        הרשימה נפתחת על מי שבתשלום. הכפתורים למטה מחליפים בין בתשלום, לא שילמו ושאר החשבונות. לחיצה על &quot;פרטים&quot; פותחת את כרטיס הקשר.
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

      <div role="group" aria-label="סינון לפי תשלום" className="mt-5 flex flex-wrap gap-2">
        {BILLING_VIEWS.map(([value, label]) => {
          const selected = filters.billing === value;
          const count =
            value === "all"
              ? matching.length
              : matching.filter((user) => user.billing === value).length;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={selected}
              onClick={() => setFilter("billing", value)}
              className={`min-h-11 rounded-full border px-4 text-sm font-bold ${
                selected
                  ? "border-violet-800 bg-violet-800 text-white"
                  : "border-slate-300 bg-white text-slate-800 hover:bg-violet-50"
              }`}
            >
              {label} ({count})
            </button>
          );
        })}
      </div>
      {filters.billing === "none" ? (
        <p className="mt-3 text-sm text-slate-700">
          חשבונות בלי מנוי אף פעם. הגישה לדוחות חסומה להם, והרשמה חוזרת עם אותו אימייל מחליפה את הפרטים.
        </p>
      ) : null}
      {filters.billing === "demo" ? (
        <p className="mt-3 text-sm text-slate-700">
          חשבונות בדיקה שהגישה שלהם נפתחה בלי חיוב. הם לא נספרים בין המנויים בתשלום.
        </p>
      ) : null}

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <label className="block text-sm font-semibold text-slate-800">
          חיפוש
          <input
            type="search"
            value={filters.query}
            onChange={(e) => setFilter("query", e.target.value)}
            className={fieldClass}
            placeholder="שם, אימייל או טלפון"
          />
        </label>
        <label className="block text-sm font-semibold text-slate-800">
          מסלול
          <select value={filters.plan} onChange={(e) => setFilter("plan", e.target.value)} className={fieldClass}>
            <option value="all">הכול</option>
            <option value="אין מנוי">אין מנוי</option>
            <option value="בסיסי">בסיסי</option>
            <option value="מקצועי">מקצועי</option>
            <option value="ארגוני">ארגוני</option>
            <option value="ניהול">ניהול</option>
          </select>
        </label>
        <label className="block text-sm font-semibold text-slate-800">
          סוג חשבון
          <select value={filters.kind} onChange={(e) => setFilter("kind", e.target.value)} className={fieldClass}>
            <option value="all">הכול</option>
            <option value="real">משתמש אמיתי</option>
            <option value="tester">חשבון בדיקה</option>
            <option value="admin">מנהל האתר</option>
            <option value="internal">פנימי</option>
          </select>
        </label>
      </div>
      {isFiltered ? (
        <button
          type="button"
          onClick={() => onFiltersChange(DEFAULT_USERS)}
          className="mt-3 min-h-8 text-sm font-semibold text-violet-800 underline"
        >
          ניקוי הסינון
        </button>
      ) : null}

      <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
        <table className="min-w-full text-right text-sm">
          <thead className="bg-slate-50 text-slate-700">
            <tr>
              <th scope="col" className="px-3 py-3">משתמש</th>
              <th scope="col" className="hidden px-3 py-3 md:table-cell">טלפון</th>
              <th scope="col" className="px-3 py-3">תשלום</th>
              <th scope="col" className="hidden px-3 py-3 sm:table-cell">מסלול</th>
              <th scope="col" className="hidden px-3 py-3 lg:table-cell">סוג</th>
              <th scope="col" className="hidden px-3 py-3 md:table-cell">תאריך הרשמה</th>
              <th scope="col" className="hidden px-3 py-3 lg:table-cell">כניסה אחרונה</th>
              <th scope="col" className="px-3 py-3">
                <span className="sr-only">פעולה</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {pageItems.length === 0 ? (
              <tr>
                <td className="px-3 py-6 text-center text-slate-600" colSpan={8}>
                  אין משתמשים שמתאימים לחיפוש.
                </td>
              </tr>
            ) : null}
            {pageItems.map((user) => {
              const open = openId === user.id;
              const draft = draftFor(user);
              const badge = BILLING_BADGES[user.billing];
              const name = user.full_name || user.email;
              return (
                <Fragment key={user.id}>
                  <tr className={`border-t border-slate-100 ${open ? "bg-violet-50/60" : "hover:bg-slate-50"}`}>
                    <td className="w-full max-w-0 px-3 py-3 md:w-auto md:max-w-64">
                      <p className="truncate font-bold text-slate-900">{user.full_name || "בלי שם"}</p>
                      <p className="truncate text-right text-slate-600" dir="ltr" title={user.email}>
                        {user.email}
                      </p>
                    </td>
                    <td className="hidden whitespace-nowrap px-3 py-3 md:table-cell">
                      <span dir="ltr">{user.phone || "אין"}</span>
                    </td>
                    <td className="px-3 py-3">
                      <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${badge.className}`}>
                        {badge.label}
                      </span>
                      {user.billing === "none" ? (
                        <p className="mt-1 text-xs font-semibold text-slate-700">{unpaidStage(user)}</p>
                      ) : null}
                      {user.past_due ? <p className="mt-1 text-xs font-semibold text-rose-800">החיוב נכשל</p> : null}
                      {user.cancel_scheduled ? (
                        <p className="mt-1 text-xs font-semibold text-amber-800">ביטול מתוזמן</p>
                      ) : null}
                    </td>
                    <td className="hidden px-3 py-3 sm:table-cell">{user.tier}</td>
                    <td className="hidden px-3 py-3 lg:table-cell">{crmKindLabel(user.crm_kind)}</td>
                    <td className="hidden px-3 py-3 md:table-cell">{formatDate(user.created_at)}</td>
                    <td className="hidden px-3 py-3 lg:table-cell">{formatDate(user.last_sign_in_at)}</td>
                    <td className="px-3 py-3 text-left">
                      <button
                        type="button"
                        onClick={() => setOpenId(open ? "" : user.id)}
                        aria-expanded={open}
                        aria-label={`${open ? "סגירת" : "פתיחת"} הפרטים של ${name}`}
                        className="min-h-9 rounded-lg border border-violet-300 bg-white px-3 font-semibold text-violet-800 hover:bg-violet-50"
                      >
                        {open ? "סגירה" : "פרטים"}
                      </button>
                    </td>
                  </tr>
                  {open ? (
                    <tr className="bg-violet-50/60">
                      <td colSpan={8} className="px-3 pb-4">
                        <div className="rounded-2xl border border-violet-200 bg-white p-4">
                          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            <div className="sm:col-span-2 lg:col-span-4">
                              <dt className="font-semibold text-slate-600">אימייל</dt>
                              <dd className="break-all text-right" dir="ltr">
                                {user.email}
                              </dd>
                            </div>
                            <div>
                              <dt className="font-semibold text-slate-600">מסלול וסוג</dt>
                              <dd>
                                {user.tier}, {crmKindLabel(user.crm_kind)}
                              </dd>
                            </div>
                            <div>
                              <dt className="font-semibold text-slate-600">תאריך הרשמה</dt>
                              <dd>{formatDateTime(user.created_at)}</dd>
                            </div>
                            <div>
                              <dt className="font-semibold text-slate-600">כניסה אחרונה</dt>
                              <dd>{formatDateTime(user.last_sign_in_at)}</dd>
                            </div>
                            <div>
                              <dt className="font-semibold text-slate-600">דיוור שיווקי</dt>
                              <dd>
                                {user.consent_at ? (user.marketing_opt_in ? "יש הסכמה" : "אין הסכמה") : "אין רשומה"}
                                {user.unsubscribe_path ? (
                                  <button
                                    type="button"
                                    onClick={() => copyUnsubscribe(user)}
                                    className="block min-h-6 font-semibold text-violet-800 underline"
                                  >
                                    {copiedId === user.id ? "הקישור הועתק" : "העתקת קישור הסרה"}
                                  </button>
                                ) : null}
                              </dd>
                            </div>
                          </dl>
                          <div className="mt-4 grid gap-3 sm:grid-cols-2">
                            {user.crm_kind === "admin" ? (
                              <p className="self-end text-slate-600">מנהל האתר נקבע לפי אימייל הניהול.</p>
                            ) : (
                              <label className="block font-semibold text-slate-800">
                                סוג חשבון
                                <select
                                  value={draft.kind}
                                  onChange={(e) => setDraft(user, { kind: e.target.value })}
                                  className={fieldClass}
                                >
                                  <option value="auto">אוטומטי</option>
                                  <option value="real">משתמש אמיתי</option>
                                  <option value="tester">חשבון בדיקה</option>
                                  <option value="internal">פנימי</option>
                                </select>
                              </label>
                            )}
                            <label className="block font-semibold text-slate-800">
                              טלפון
                              <input
                                value={draft.phone}
                                onChange={(e) => setDraft(user, { phone: e.target.value })}
                                className={fieldClass}
                                dir="ltr"
                              />
                            </label>
                            <label className="block font-semibold text-slate-800 sm:col-span-2">
                              הערה פנימית
                              <textarea
                                value={draft.note}
                                onChange={(e) => setDraft(user, { note: e.target.value })}
                                className={fieldClass}
                                rows={2}
                              />
                            </label>
                          </div>
                          <div className="mt-3 flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => saveUser(user)}
                              disabled={busyId === user.id}
                              className="rounded-xl gradient-bg px-5 py-2.5 font-bold text-white disabled:opacity-60"
                            >
                              {busyId === user.id ? "שמירה…" : "שמירת הכרטיס"}
                            </button>
                            <p role="status" className="font-semibold text-emerald-800">
                              {savedId === user.id ? "נשמר" : ""}
                            </p>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <AdminPagination label="דפדוף ברשימת המשתמשים" {...pagination} />
    </section>
  );
}
