"use client";

import { useEffect, useState } from "react";

type AdminUser = {
  id: string;
  email: string;
  full_name: string;
  tier: string;
  created_at: string;
  last_sign_in_at: string | null;
  terms_accepted?: boolean;
  marketing_opt_in?: boolean;
  consent_at?: string | null;
};

type AdminCoupon = {
  id: string;
  code: string;
  plan_id: "basic" | "guide" | "all";
  benefit_type: "intro_price" | "percent";
  intro_price: string | null;
  percent_off: number | null;
  duration_months: number;
  max_redemptions: number | null;
  times_used: number;
  expires_at: string | null;
  active: boolean;
  note: string;
  paddle_discount_id: string | null;
};

type Overview = {
  schemaReady: boolean;
  stats: {
    totalUsers: number;
    signedUpLastMonth: number;
    deletedLastMonth: number | null;
    activeCoupons: number;
  };
  users: AdminUser[];
  coupons: AdminCoupon[];
};

const emptyForm: {
  code: string;
  plan_id: "basic" | "guide" | "all";
  benefit_type: "intro_price" | "percent";
  intro_price: string;
  percent_off: number;
  duration_months: number;
  max_redemptions: string;
  expires_at: string;
  note: string;
} = {
  code: "",
  plan_id: "guide",
  benefit_type: "intro_price",
  intro_price: "₪29",
  percent_off: 20,
  duration_months: 3,
  max_redemptions: "",
  expires_at: "",
  note: "",
};

function formatDate(value: string | null) {
  if (!value) return "אין";
  return new Date(value).toLocaleString("he-IL");
}

export default function AdminDashboard() {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await fetch("/api/admin/overview");
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || "לא ניתן לטעון את נתוני הניהול");
      return;
    }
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

  async function createCoupon(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          percent_off: form.benefit_type === "percent" ? Number(form.percent_off) : null,
          max_redemptions: form.max_redemptions ? Number(form.max_redemptions) : null,
          expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "יצירת הקופון נכשלה");
        return;
      }
      setForm(emptyForm);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function toggleCoupon(coupon: AdminCoupon) {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/coupons", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: coupon.id, active: !coupon.active }),
      });
      const json = await res.json();
      if (!res.ok) setError(json.error || "עדכון הקופון נכשל");
      await load();
    } finally {
      setBusy(false);
    }
  }

  if (error && !data) {
    return (
      <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 font-semibold text-rose-800">
        {error}
      </p>
    );
  }

  if (!data) {
    return <p role="status">טעינת נתוני הניהול…</p>;
  }

  return (
    <div className="space-y-8">
      {error && (
        <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 font-semibold text-rose-800">
          {error}
        </p>
      )}

      {!data.schemaReady && (
        <p role="status" className="rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
          טבלאות הניהול עדיין לא הורצו במסד. יש להריץ את הקובץ supabase/admin.sql ב־Supabase.
        </p>
      )}

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["משתמשים רשומים", data.stats.totalUsers],
          ["נרשמו ב־30 הימים האחרונים", data.stats.signedUpLastMonth],
          ["נמחקו ב־30 הימים האחרונים", data.stats.deletedLastMonth ?? "יופעל אחרי הרצת היומן"],
          ["קופונים פעילים", data.stats.activeCoupons],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-2xl border border-white/80 bg-white/85 p-5 shadow-lg shadow-violet-900/5">
            <p className="text-sm font-semibold text-slate-600">{label}</p>
            <p className="mt-2 text-3xl font-extrabold text-slate-900">{value}</p>
          </div>
        ))}
      </section>

      <section className="rounded-[2rem] border border-white/80 bg-white/85 p-6 shadow-xl shadow-violet-900/5">
        <h2 className="text-xl font-extrabold text-slate-900">יצירת קופון</h2>
        <form onSubmit={createCoupon} className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-semibold text-slate-800">
            קוד
            <input
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3"
              dir="ltr"
              required
            />
          </label>
          <label className="block text-sm font-semibold text-slate-800">
            מסלול
            <select
              value={form.plan_id}
              onChange={(e) => setForm({ ...form, plan_id: e.target.value as typeof form.plan_id })}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3"
            >
              <option value="guide">מקצועי</option>
              <option value="basic">בסיסי</option>
              <option value="all">בסיסי ומקצועי</option>
            </select>
          </label>
          <label className="block text-sm font-semibold text-slate-800">
            סוג הטבה
            <select
              value={form.benefit_type}
              onChange={(e) => setForm({ ...form, benefit_type: e.target.value as typeof form.benefit_type })}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3"
            >
              <option value="intro_price">מחיר לחודשים הראשונים</option>
              <option value="percent">אחוז הנחה</option>
            </select>
          </label>
          {form.benefit_type === "intro_price" ? (
            <label className="block text-sm font-semibold text-slate-800">
              מחיר לחודשים הראשונים
              <input
                value={form.intro_price}
                onChange={(e) => setForm({ ...form, intro_price: e.target.value })}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3"
              />
            </label>
          ) : (
            <label className="block text-sm font-semibold text-slate-800">
              אחוז הנחה
              <input
                type="number"
                min={1}
                max={100}
                value={form.percent_off}
                onChange={(e) => setForm({ ...form, percent_off: Number(e.target.value) })}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3"
              />
            </label>
          )}
          <label className="block text-sm font-semibold text-slate-800">
            מספר חודשים
            <input
              type="number"
              min={1}
              value={form.duration_months}
              onChange={(e) => setForm({ ...form, duration_months: Number(e.target.value) })}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3"
            />
          </label>
          <label className="block text-sm font-semibold text-slate-800">
            מגבלת שימושים
            <input
              type="number"
              min={1}
              value={form.max_redemptions}
              onChange={(e) => setForm({ ...form, max_redemptions: e.target.value })}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3"
              placeholder="בלי מגבלה"
            />
          </label>
          <label className="block text-sm font-semibold text-slate-800">
            תאריך תפוגה
            <input
              type="datetime-local"
              value={form.expires_at}
              onChange={(e) => setForm({ ...form, expires_at: e.target.value })}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3"
            />
          </label>
          <label className="block text-sm font-semibold text-slate-800 sm:col-span-2">
            הערה פנימית
            <input
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3"
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl gradient-bg px-5 py-3 font-bold text-white disabled:opacity-60 sm:col-span-2"
          >
            יצירת קופון
          </button>
        </form>
      </section>

      <section className="rounded-[2rem] border border-white/80 bg-white/85 p-6 shadow-xl shadow-violet-900/5">
        <h2 className="text-xl font-extrabold text-slate-900">קופונים</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full text-right text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-600">
                <th className="px-3 py-2">קוד</th>
                <th className="px-3 py-2">מסלול</th>
                <th className="px-3 py-2">הטבה</th>
                <th className="px-3 py-2">שימושים</th>
                <th className="px-3 py-2">סטטוס</th>
                <th className="px-3 py-2">קופה</th>
                <th className="px-3 py-2">פעולה</th>
              </tr>
            </thead>
            <tbody>
              {data.coupons.length === 0 ? (
                <tr>
                  <td className="px-3 py-4 text-slate-600" colSpan={7}>
                    אין קודי קופון עדיין.
                  </td>
                </tr>
              ) : null}
              {data.coupons.map((coupon) => (
                <tr key={coupon.id} className="border-b border-slate-100">
                  <td className="px-3 py-3 font-bold" dir="ltr">{coupon.code}</td>
                  <td className="px-3 py-3">{coupon.plan_id === "guide" ? "מקצועי" : coupon.plan_id === "basic" ? "בסיסי" : "הכול"}</td>
                  <td className="px-3 py-3">
                    {coupon.benefit_type === "percent"
                      ? coupon.duration_months === 1
                        ? `${coupon.percent_off}% לחודש הראשון`
                        : `${coupon.percent_off}% ל־${coupon.duration_months} חודשים`
                      : coupon.duration_months === 1
                        ? `${coupon.intro_price} לחודש הראשון`
                        : `${coupon.intro_price} ל־${coupon.duration_months} חודשים`}
                  </td>
                  <td className="px-3 py-3">
                    {coupon.times_used}
                    {coupon.max_redemptions ? ` / ${coupon.max_redemptions}` : ""}
                  </td>
                  <td className="px-3 py-3">{coupon.active ? "פעיל" : "כבוי"}</td>
                  <td className="px-3 py-3">
                    {coupon.paddle_discount_id ? "מחובר לקופה" : "לא מחובר לקופה"}
                  </td>
                  <td className="px-3 py-3">
                    <button
                      type="button"
                      onClick={() => toggleCoupon(coupon)}
                      className="font-semibold text-violet-800 hover:underline"
                    >
                      {coupon.active ? "כיבוי" : "הפעלה"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-[2rem] border border-white/80 bg-white/85 p-6 shadow-xl shadow-violet-900/5">
        <h2 className="text-xl font-extrabold text-slate-900">משתמשים</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full text-right text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-600">
                <th className="px-3 py-2">שם</th>
                <th className="px-3 py-2">אימייל</th>
                <th className="px-3 py-2">מסלול</th>
                <th className="px-3 py-2">תאריך הרשמה</th>
                <th className="px-3 py-2">אישור תקנון</th>
                <th className="px-3 py-2">דיוור שיווקי</th>
                <th className="px-3 py-2">כניסה אחרונה</th>
              </tr>
            </thead>
            <tbody>
              {data.users.map((user) => (
                <tr key={user.id} className="border-b border-slate-100">
                  <td className="px-3 py-3">{user.full_name || "אין"}</td>
                  <td className="px-3 py-3" dir="ltr">{user.email}</td>
                  <td className="px-3 py-3">{user.tier || "אין מנוי"}</td>
                  <td className="px-3 py-3">{formatDate(user.created_at)}</td>
                  <td className="px-3 py-3">
                    {user.terms_accepted
                      ? formatDate(user.consent_at ?? user.created_at)
                      : "אין רשומה"}
                  </td>
                  <td className="px-3 py-3">
                    {user.consent_at
                      ? user.marketing_opt_in
                        ? "יש הסכמה"
                        : "אין הסכמה"
                      : "אין רשומה"}
                  </td>
                  <td className="px-3 py-3">{formatDate(user.last_sign_in_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
