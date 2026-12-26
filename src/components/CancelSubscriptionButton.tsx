"use client";

import { hebrewError } from "@/lib/hebrew-error";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function CancelSubscriptionButton({
  legacyPrice = false,
}: {
  /** The current price is no longer sold, so coming back costs more. */
  legacyPrice?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function cancel() {
    const confirmed = window.confirm(
      "לבטל את המנוי? לא יתבצע חיוב נוסף. הגישה תישאר עד סוף התקופה שכבר שולמה. אם יש תשלום באיחור על התקופה הנוכחית, Paddle עשוי להמשיך לנסות לגבות אותו עד סוף התקופה." +
        (legacyPrice
          ? " המחיר הנוכחי במנוי, ₪39 לחודש, כבר לא נמכר. הצטרפות מחדש אחרי הביטול תהיה במחיר ₪49 לחודש."
          : "")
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
      router.push("/home?cancel=scheduled");
      router.refresh();
    } catch (err) {
      setError(hebrewError(err, "לא הצלחנו לבטל את המנוי כרגע."));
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
        {busy ? "ביטול…" : "ביטול מנוי"}
      </button>
      {error ? (
        <p role="alert" className="mt-2 text-sm font-semibold text-rose-800">
          {error}
        </p>
      ) : null}
    </div>
  );
}
