"use client";

import { hebrewError } from "@/lib/hebrew-error";
import { useId, useState } from "react";

const inputCls =
  "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition-colors focus:border-violet-700 focus:ring-4 focus:ring-violet-200";

export default function AccountProfileForm({
  initialName,
  initialPhone,
}: {
  initialName: string;
  initialPhone: string;
}) {
  const formId = useId();
  const [fullName, setFullName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaved(false);
    setBusy(true);
    try {
      const res = await fetch("/api/account/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, phone }),
      });
      const json = (await res.json()) as {
        error?: string;
        fullName?: string;
        phone?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || "שמירת הפרטים נכשלה");
      }
      setFullName(json.fullName ?? fullName);
      setPhone(json.phone ?? phone);
      setSaved(true);
    } catch (err) {
      setError(hebrewError(err, "שמירת הפרטים נכשלה"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-10 border-t border-violet-100 pt-8">
      <h2 className="text-2xl font-extrabold text-slate-900">פרטי החשבון</h2>
      <p className="mt-2 text-sm text-slate-700">
        אפשר לעדכן שם, ואם רוצים גם מספר טלפון ליצירת קשר.
      </p>
      <form onSubmit={submit} className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-slate-800">
          שם מלא
          <input
            id={`${formId}-name`}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className={`${inputCls} mt-1.5`}
            autoComplete="name"
            required
          />
        </label>
        <label className="block text-sm font-semibold text-slate-800">
          טלפון
          <input
            id={`${formId}-phone`}
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className={`${inputCls} mt-1.5`}
            autoComplete="tel"
            dir="ltr"
            placeholder="לא חובה"
          />
        </label>
        {error ? (
          <p role="alert" className="rounded-xl bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-800 sm:col-span-2">
            {error}
          </p>
        ) : null}
        {saved ? (
          <p role="status" className="rounded-xl bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800 sm:col-span-2">
            הפרטים נשמרו.
          </p>
        ) : null}
        <button
          type="submit"
          disabled={busy}
          className="rounded-xl gradient-bg px-5 py-3 font-bold text-white disabled:opacity-60 sm:col-span-2"
        >
          {busy ? "שמירה" : "שמירת הפרטים"}
        </button>
      </form>
    </section>
  );
}
