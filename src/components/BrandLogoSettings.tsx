"use client";

import { hebrewError } from "@/lib/hebrew-error";
import { useRef, useState } from "react";
import { fileToBrandLogo } from "@/lib/brand-logo";

export default function BrandLogoSettings({
  initialLogo,
}: {
  initialLogo: string | null;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [brandLogo, setBrandLogo] = useState(initialLogo);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  async function saveLogo(logo: string) {
    const res = await fetch("/api/account/brand", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ logo }),
    });
    const json = (await res.json()) as { error?: string; brandLogo?: string | null };
    if (!res.ok) {
      throw new Error(json.error || "שמירת הלוגו נכשלה");
    }
    setBrandLogo(json.brandLogo ?? null);
    setSaved(true);
  }

  async function uploadLogo(file: File | undefined) {
    setError("");
    setSaved(false);
    if (!file) return;
    setBusy(true);
    try {
      const logo = await fileToBrandLogo(file);
      await saveLogo(logo);
    } catch (err) {
      setError(hebrewError(err, "שמירת הלוגו נכשלה"));
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function clearLogo() {
    setError("");
    setSaved(false);
    setBusy(true);
    try {
      await saveLogo("");
    } catch (err) {
      setError(hebrewError(err, "הסרת הלוגו נכשלה"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="brand" className="mt-10 border-t border-violet-100 pt-8">
      <h2 className="text-2xl font-extrabold text-slate-900">מיתוג אישי</h2>
      <p className="mt-3 text-sm text-slate-700">
        אפשר להעלות תמונת לוגו. הלוגו נשמר בחשבון ומופיע בראש כל דוח, במקום קבוע.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg"
          className="sr-only"
          aria-label="קובץ הלוגו"
          tabIndex={-1}
          onChange={(e) => uploadLogo(e.target.files?.[0])}
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          className="rounded-full gradient-bg px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-violet-500/30 disabled:opacity-60"
        >
          {busy ? "שמירה" : brandLogo ? "החלפת לוגו" : "הוספת לוגו"}
        </button>
        {brandLogo ? (
          <button
            type="button"
            disabled={busy}
            onClick={clearLogo}
            className="rounded-full border border-violet-200 bg-white px-5 py-2.5 text-sm font-semibold text-violet-800 hover:bg-violet-50 disabled:opacity-60"
          >
            הסרת לוגו
          </button>
        ) : null}
      </div>
      {brandLogo ? (
        <div className="mt-4 inline-flex rounded-2xl border border-slate-200 bg-white p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={brandLogo} alt="לוגו אישי" className="h-16 w-auto" />
        </div>
      ) : (
        <p className="mt-4 text-sm text-slate-600">עדיין לא נוסף לוגו.</p>
      )}
      {saved ? (
        <p role="status" className="mt-3 text-sm font-semibold text-emerald-800">
          הלוגו נשמר, והוא יופיע בראש הדוח.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-3 text-sm font-semibold text-rose-800">
          {error}
        </p>
      ) : null}
    </section>
  );
}
