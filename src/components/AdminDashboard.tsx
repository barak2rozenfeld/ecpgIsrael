"use client";

import { useEffect, useState } from "react";
import AdminCoupons, { type AdminCoupon } from "@/components/AdminCoupons";
import AdminCrmUsers, { ALL_USERS, DEFAULT_USERS, type AdminCrmUser, type UserFilters } from "@/components/AdminCrmUsers";
import AdminHiliUsage from "@/components/AdminHiliUsage";
import AdminOrgPanel from "@/components/AdminOrgPanel";

type Overview = {
  schemaReady: boolean;
  crmReady: boolean;
  billing: {
    realUsers: number;
    paidSubscribers: number;
    paidProfessional: number;
    paidBasic: number;
    orgUsers: number;
    unpaidUsers: number;
    endedUsers: number;
    pastDue: number;
    cancelScheduled: number;
    paidWithoutAccount: number;
  } | null;
  stats: {
    totalUsers: number;
    signedUpLastMonth: number;
    deletedLastMonth: number | null;
    activeCoupons: number;
    testerUsers: number;
    adminUsers: number;
    internalUsers: number;
  };
  users: AdminCrmUser[];
  coupons: AdminCoupon[];
};

const TABS = [
  { id: "users", label: "משתמשים" },
  { id: "coupons", label: "קופונים" },
  { id: "orgs", label: "ארגונים" },
  { id: "hili", label: "הילי" },
] as const;

type TabId = (typeof TABS)[number]["id"];

function percent(part: number, whole: number) {
  return whole ? Math.round((part / whole) * 100) : 0;
}

export default function AdminDashboard() {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<TabId>("users");
  const [filters, setFilters] = useState<UserFilters>(DEFAULT_USERS);

  async function load() {
    const res = await fetch("/api/admin/overview");
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || "לא ניתן לטעון את נתוני הניהול");
      return;
    }
    setError("");
    setData(json);
  }

  useEffect(() => {
    let cancelled = false;
    async function loadOverview() {
      try {
        const res = await fetch("/api/admin/overview");
        const json = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setError(json.error || "לא ניתן לטעון את נתוני הניהול");
          return;
        }
        setData(json);
      } catch {
        if (!cancelled) setError("לא ניתן לטעון את נתוני הניהול");
      }
    }
    void loadOverview();
    return () => {
      cancelled = true;
    };
  }, []);

  // A summary card opens the list that it counted, so the number can be checked.
  function showUsers(billing: string) {
    setFilters({ ...ALL_USERS, kind: "real", billing });
    setTab("users");
    document.getElementById("admin-tabs")?.scrollIntoView({ block: "start" });
  }

  function onTabKey(event: React.KeyboardEvent) {
    const index = TABS.findIndex((item) => item.id === tab);
    // The page runs right to left, so the next tab is on the left.
    const next =
      event.key === "ArrowLeft"
        ? (index + 1) % TABS.length
        : event.key === "ArrowRight"
          ? (index - 1 + TABS.length) % TABS.length
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? TABS.length - 1
              : null;
    if (next === null) return;
    event.preventDefault();
    setTab(TABS[next].id);
    document.getElementById(`admin-tab-${TABS[next].id}`)?.focus();
  }

  return (
    <div className="space-y-6">
      {error ? (
        <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 font-semibold text-rose-800">
          {error}
        </p>
      ) : null}
      {data && !data.schemaReady ? (
        <p role="status" className="rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
          טבלאות הניהול עדיין לא הורצו במסד. יש להריץ את הקובץ supabase/admin.sql ב־Supabase.
        </p>
      ) : null}

      {data ? (
        <Summary data={data} onShowUsers={showUsers} />
      ) : error ? null : (
        <p role="status">טעינת נתוני הניהול…</p>
      )}

      <div
        id="admin-tabs"
        role="tablist"
        aria-label="אזורי הניהול"
        onKeyDown={onTabKey}
        className="flex scroll-mt-4 gap-1 overflow-x-auto rounded-2xl border border-white/80 bg-white/90 p-1.5 shadow-lg shadow-violet-900/5"
      >
        {TABS.map((item) => {
          const selected = tab === item.id;
          return (
            <button
              key={item.id}
              id={`admin-tab-${item.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`admin-panel-${item.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setTab(item.id)}
              className={`min-h-11 flex-1 whitespace-nowrap rounded-xl px-4 font-bold ${
                selected ? "gradient-bg text-white" : "text-slate-700 hover:bg-violet-50"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Hidden panels stay mounted, so filters, drafts and pages are kept between tabs. */}
      {TABS.map((item) => (
        <div
          key={item.id}
          id={`admin-panel-${item.id}`}
          role="tabpanel"
          aria-labelledby={`admin-tab-${item.id}`}
          hidden={tab !== item.id}
        >
          {item.id === "users" && data ? (
            <AdminCrmUsers
              users={data.users}
              crmReady={data.crmReady !== false}
              filters={filters}
              onFiltersChange={setFilters}
              onReload={load}
            />
          ) : item.id === "coupons" && data ? (
            <AdminCoupons coupons={data.coupons} onReload={load} />
          ) : item.id === "orgs" ? (
            <AdminOrgPanel />
          ) : item.id === "hili" ? (
            <AdminHiliUsage />
          ) : null}
        </div>
      ))}
    </div>
  );
}

function Summary({ data, onShowUsers }: { data: Overview; onShowUsers: (billing: string) => void }) {
  const { billing, stats } = data;
  const cards = billing
    ? [
        {
          billing: "paid",
          label: "מנויים בתשלום",
          value: billing.paidSubscribers,
          hint: `מקצועי ${billing.paidProfessional}, בסיסי ${billing.paidBasic}`,
          dot: "bg-emerald-600",
        },
        {
          billing: "none",
          label: "נרשמו ולא שילמו",
          value: billing.unpaidUsers,
          hint: billing.endedUsers
            ? `ועוד ${billing.endedUsers} עם מנוי לא פעיל`
            : "אין להם גישה לדוחות",
          dot: "bg-amber-500",
        },
        {
          billing: "org",
          label: "דרך ארגון",
          value: billing.orgUsers,
          hint: "הגישה מגיעה מהארגון",
          dot: "bg-sky-500",
        },
        {
          billing: "all",
          label: "משתמשים אמיתיים",
          value: billing.realUsers,
          hint: "בתשלום, בלי מנוי ודרך ארגון",
          dot: "bg-violet-600",
        },
      ]
    : [];
  const small: [string, number | string][] = [
    ["רשומים בסך הכול", stats.totalUsers],
    ["נרשמו ב־30 ימים", stats.signedUpLastMonth],
    ["נמחקו ב־30 ימים", stats.deletedLastMonth ?? "אין יומן"],
    ["קופונים פעילים", stats.activeCoupons],
    ["חשבונות בדיקה", stats.testerUsers],
    ["פנימיים", stats.internalUsers],
    ["מנהלי האתר", stats.adminUsers],
  ];

  return (
    <section aria-labelledby="admin-summary" className="space-y-4">
      <h2 id="admin-summary" className="sr-only">
        סיכום מנויים ומשתמשים
      </h2>

      {billing ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {cards.map((card) => (
              <button
                key={card.billing}
                type="button"
                onClick={() => onShowUsers(card.billing)}
                className="rounded-2xl border border-white/80 bg-white/90 p-4 text-right shadow-lg shadow-violet-900/5 transition hover:border-violet-300 hover:shadow-xl sm:p-5"
              >
                <span className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <span className={`h-2.5 w-2.5 rounded-full ${card.dot}`} aria-hidden="true" />
                  {card.label}
                </span>
                <span className="mt-1 block text-4xl font-extrabold text-slate-900">{card.value}</span>
                <span className="mt-1 block text-xs text-slate-600">{card.hint}</span>
              </button>
            ))}
          </div>

          {billing.realUsers ? (
            <div className="rounded-2xl border border-white/80 bg-white/90 px-5 py-4 shadow-lg shadow-violet-900/5">
              <p className="text-sm font-semibold text-slate-800">
                {percent(billing.paidSubscribers, billing.realUsers)}% מהמשתמשים האמיתיים בתשלום
              </p>
              <div className="mt-2 flex h-3 overflow-hidden rounded-full bg-slate-300" aria-hidden="true">
                <span
                  className="bg-emerald-600"
                  style={{ width: `${(billing.paidSubscribers / billing.realUsers) * 100}%` }}
                />
                <span
                  className="bg-sky-500"
                  style={{ width: `${(billing.orgUsers / billing.realUsers) * 100}%` }}
                />
              </div>
            </div>
          ) : null}

          {billing.pastDue || billing.cancelScheduled || billing.paidWithoutAccount ? (
            <ul className="space-y-1 rounded-2xl bg-amber-50 px-5 py-3 text-sm font-semibold text-amber-900">
              {billing.pastDue ? <li>מנויים בתשלום שהחיוב שלהם נכשל: {billing.pastDue}</li> : null}
              {billing.cancelScheduled ? <li>מנויים בתשלום עם ביטול מתוזמן: {billing.cancelScheduled}</li> : null}
              {billing.paidWithoutAccount ? (
                <li>כתובות עם מנוי פעיל ב־Paddle ובלי חשבון באתר, לא נספרו למעלה: {billing.paidWithoutAccount}</li>
              ) : null}
            </ul>
          ) : null}
        </>
      ) : (
        <p role="alert" className="rounded-xl bg-amber-50 px-4 py-3 font-semibold text-amber-900">
          נתוני המנויים לא זמינים כרגע, ולכן לא מוצגת ספירה.
        </p>
      )}

      <dl className="flex flex-wrap gap-2 text-sm">
        {small.map(([label, value]) => (
          <div key={label} className="flex items-center gap-2 rounded-full border border-white/80 bg-white/90 px-4 py-2">
            <dt className="text-slate-600">{label}</dt>
            <dd className="font-extrabold text-slate-900">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
