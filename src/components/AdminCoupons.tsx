"use client";

import { useState } from "react";
import AdminPagination, { usePagination } from "@/components/AdminPagination";

export type AdminCoupon = {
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

const fieldClass = "mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5";

function planName(plan: AdminCoupon["plan_id"]) {
  return plan === "guide" ? "מקצועי" : plan === "basic" ? "בסיסי" : "הכול";
}

function benefitText(coupon: AdminCoupon) {
  const value = coupon.benefit_type === "percent" ? `${coupon.percent_off}%` : coupon.intro_price;
  return coupon.duration_months === 1
    ? `${value} לחודש הראשון`
    : `${value} ל־${coupon.duration_months} חודשים`;
}

export default function AdminCoupons({
  coupons,
  onReload,
}: {
  coupons: AdminCoupon[];
  onReload: () => Promise<void>;
}) {
  const [form, setForm] = useState(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { pageItems, ...pagination } = usePagination(coupons);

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
      setShowForm(false);
      await onReload();
    } finally {
      setBusy(false);
    }
  }

  async function toggleCoupon(coupon: AdminCoupon) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/coupons", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: coupon.id, active: !coupon.active }),
      });
      const json = await res.json();
      if (!res.ok) setError(json.error || "עדכון הקופון נכשל");
      await onReload();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-3xl border border-white/80 bg-white/90 p-5 shadow-xl shadow-violet-900/5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-extrabold text-slate-900">קופונים</h2>
        <button
          type="button"
          onClick={() => setShowForm((open) => !open)}
          aria-expanded={showForm}
          className="rounded-xl gradient-bg px-5 py-2.5 font-bold text-white"
        >
          {showForm ? "סגירת הטופס" : "קופון חדש"}
        </button>
      </div>

      {error ? (
        <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
          {error}
        </p>
      ) : null}

      {showForm ? (
        <form
          onSubmit={createCoupon}
          className="mt-4 grid gap-4 rounded-2xl border border-violet-200 bg-violet-50/60 p-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          <label className="block text-sm font-semibold text-slate-800">
            קוד
            <input
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              className={fieldClass}
              dir="ltr"
              required
            />
          </label>
          <label className="block text-sm font-semibold text-slate-800">
            מסלול
            <select
              value={form.plan_id}
              onChange={(e) => {
                const plan = e.target.value as typeof form.plan_id;
                setForm({
                  ...form,
                  plan_id: plan,
                  benefit_type: plan === "all" ? "percent" : form.benefit_type,
                });
              }}
              className={fieldClass}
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
              className={fieldClass}
            >
              <option value="intro_price" disabled={form.plan_id === "all"}>
                מחיר לחודשים הראשונים
              </option>
              <option value="percent">אחוז הנחה</option>
            </select>
            {form.plan_id === "all" ? (
              <span className="mt-1 block text-xs font-normal text-slate-600">
                קופון לשני המסלולים מוגדר באחוזים בלבד.
              </span>
            ) : null}
          </label>
          {form.benefit_type === "intro_price" ? (
            <label className="block text-sm font-semibold text-slate-800">
              מחיר לחודשים הראשונים
              <input
                value={form.intro_price}
                onChange={(e) => setForm({ ...form, intro_price: e.target.value })}
                className={fieldClass}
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
                className={fieldClass}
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
              className={fieldClass}
            />
          </label>
          <label className="block text-sm font-semibold text-slate-800">
            מגבלת שימושים
            <input
              type="number"
              min={1}
              value={form.max_redemptions}
              onChange={(e) => setForm({ ...form, max_redemptions: e.target.value })}
              className={fieldClass}
              placeholder="בלי מגבלה"
            />
          </label>
          <label className="block text-sm font-semibold text-slate-800">
            תאריך תפוגה
            <input
              type="datetime-local"
              value={form.expires_at}
              onChange={(e) => setForm({ ...form, expires_at: e.target.value })}
              className={fieldClass}
            />
          </label>
          <label className="block text-sm font-semibold text-slate-800 sm:col-span-2">
            הערה פנימית
            <input
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              className={fieldClass}
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl gradient-bg px-5 py-3 font-bold text-white disabled:opacity-60 sm:col-span-2 lg:col-span-3"
          >
            יצירת קופון
          </button>
        </form>
      ) : null}

      <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
        <table className="min-w-full text-right text-sm">
          <thead className="bg-slate-50 text-slate-700">
            <tr>
              <th scope="col" className="px-3 py-3">קוד</th>
              <th scope="col" className="px-3 py-3">מסלול</th>
              <th scope="col" className="px-3 py-3">הטבה</th>
              <th scope="col" className="px-3 py-3">שימושים</th>
              <th scope="col" className="px-3 py-3">סטטוס</th>
              <th scope="col" className="px-3 py-3">קופה</th>
              <th scope="col" className="px-3 py-3">פעולה</th>
            </tr>
          </thead>
          <tbody>
            {pageItems.length === 0 ? (
              <tr>
                <td className="px-3 py-6 text-center text-slate-600" colSpan={7}>
                  אין קודי קופון עדיין.
                </td>
              </tr>
            ) : null}
            {pageItems.map((coupon) => (
              <tr key={coupon.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="px-3 py-3 text-right font-bold" dir="ltr">{coupon.code}</td>
                <td className="px-3 py-3">{planName(coupon.plan_id)}</td>
                <td className="px-3 py-3">{benefitText(coupon)}</td>
                <td className="px-3 py-3">
                  {coupon.times_used}
                  {coupon.max_redemptions ? ` / ${coupon.max_redemptions}` : ""}
                </td>
                <td className="px-3 py-3">
                  <span
                    className={`inline-block rounded-full px-2.5 py-1 text-xs font-bold ${
                      coupon.active ? "bg-emerald-100 text-emerald-900" : "bg-slate-100 text-slate-800"
                    }`}
                  >
                    {coupon.active ? "פעיל" : "כבוי"}
                  </span>
                </td>
                <td className="px-3 py-3">
                  {coupon.paddle_discount_id ? "מחובר לקופה" : "לא מחובר לקופה"}
                </td>
                <td className="px-3 py-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => toggleCoupon(coupon)}
                    aria-label={`${coupon.active ? "כיבוי" : "הפעלה"} של הקופון ${coupon.code}`}
                    className="min-h-9 rounded-lg border border-violet-300 bg-white px-3 font-semibold text-violet-800 hover:bg-violet-50 disabled:opacity-60"
                  >
                    {coupon.active ? "כיבוי" : "הפעלה"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <AdminPagination label="דפדוף ברשימת הקופונים" {...pagination} />
    </section>
  );
}
