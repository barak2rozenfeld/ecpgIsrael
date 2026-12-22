"use client";

import { useId, useState } from "react";
import { normalizeCoupon, type PublicCoupon } from "@/lib/coupons";

export default function CouponBox({
  applied,
  onApplied,
}: {
  applied: PublicCoupon | null;
  onApplied: (coupon: PublicCoupon) => void;
}) {
  const inputId = useId();
  const statusId = useId();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function apply(e: React.FormEvent) {
    e.preventDefault();
    const next = normalizeCoupon(code);
    if (!next) {
      setError("נא להזין קוד קופון");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: next }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; coupon?: PublicCoupon };
      if (!res.ok || !data.coupon) {
        setError(data.error || "קוד הקופון לא תקף");
        return;
      }
      onApplied(data.coupon);
      try {
        sessionStorage.setItem("coupon", data.coupon.code);
      } catch {
        /* ignore */
      }
    } catch {
      setError("לא הצלחנו לבדוק את הקוד. נסי שוב.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={apply}
      className="mx-auto mt-8 max-w-xl rounded-[1.5rem] border border-white/80 bg-white/80 p-5 shadow-lg shadow-violet-900/5"
    >
      <label htmlFor={inputId} className="block text-sm font-semibold text-slate-800">
        קוד קופון
      </label>
      <p className="mt-1 text-sm text-slate-600">
        אם יש לכן קוד, הזינו אותו כאן. ההטבה תופיע על המסלול שהקוד חל עליו.
      </p>
      <div className="mt-3 flex flex-col gap-3 sm:flex-row">
        <input
          id={inputId}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition-colors focus:border-violet-700 focus:ring-4 focus:ring-violet-200"
          placeholder="הזיני קוד"
          autoComplete="off"
          dir="ltr"
          aria-invalid={Boolean(error)}
          aria-describedby={error || applied ? statusId : undefined}
        />
        <button
          type="submit"
          disabled={busy}
          className="whitespace-nowrap rounded-xl gradient-bg px-5 py-3 text-sm font-bold text-white shadow-lg shadow-violet-500/30 disabled:opacity-60"
        >
          {busy ? "בודקות…" : "החלת קוד"}
        </button>
      </div>
      {error && (
        <p id={statusId} role="alert" className="mt-3 text-sm font-semibold text-rose-800">
          {error}
        </p>
      )}
      {applied && !error && (
        <p id={statusId} role="status" className="mt-3 text-sm font-semibold text-emerald-800">
          הקוד נקלט. {applied.summary} ההטבה תופעל בקופה כשהתשלום יחובר.
        </p>
      )}
    </form>
  );
}
