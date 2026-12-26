"use client";

import { hebrewError } from "@/lib/hebrew-error";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { clearPrivateBrowserData } from "@/lib/local-drafts";
import { discardUnsavedWork } from "@/lib/unsaved-work";
import { createClient } from "@/lib/supabase/client";

export default function DeleteAccountButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function removeAccount() {
    const confirmed = window.confirm(
      "למחוק את החשבון? הדוחות השמורים יימחקו, ואם יש מנוי פעיל הוא יבוטל מיד. אין החזר אוטומטי על יתרת התקופה, ואפשר לבקש החזר לפי מדיניות ההחזרים."
    );
    if (!confirmed) return;

    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/account/delete", { method: "POST" });
      const data = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !data.ok) {
        throw new Error(data.error || "delete failed");
      }
      discardUnsavedWork();
      clearPrivateBrowserData();
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(hebrewError(err, "לא הצלחנו למחוק את החשבון כרגע."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={removeAccount}
        disabled={busy}
        className="rounded-full border border-rose-200 bg-white px-6 py-3 text-base font-semibold text-rose-800 disabled:opacity-60"
      >
        {busy ? "מחיקה" : "מחיקת החשבון"}
      </button>
      {error ? (
        <p role="alert" className="mt-2 text-sm font-semibold text-rose-800">
          {error}
        </p>
      ) : null}
    </div>
  );
}
