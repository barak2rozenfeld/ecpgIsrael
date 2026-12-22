"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function CancelSubscriptionButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function cancel() {
    const confirmed = window.confirm(
      "לבטל את המנוי? לא יתבצע חיוב נוסף. הגישה תישאר עד סוף התקופה שכבר שולמה."
    );
    if (!confirmed) return;

    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/account/cancel", { method: "POST" });
      const data = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !data.ok) {
        throw new Error(data.error || "cancel failed");
      }
      router.push("/account?cancel=scheduled");
      router.refresh();
    } catch (err) {
      setError((err as Error).message || "לא הצלחנו לבטל את המנוי כרגע.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={cancel}
        disabled={busy}
        className="rounded-full border border-rose-200 bg-white px-6 py-3 text-base font-semibold text-rose-800 disabled:opacity-60"
      >
        {busy ? "מבטלים…" : "ביטול מנוי"}
      </button>
      {error ? (
        <p role="alert" className="mt-2 text-sm font-semibold text-rose-800">
          {error}
        </p>
      ) : null}
    </div>
  );
}
