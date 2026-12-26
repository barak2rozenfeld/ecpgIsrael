"use client";

import { hebrewError } from "@/lib/hebrew-error";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function ResumeSubscriptionButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function resume() {
    if (
      !window.confirm(
        "להשאיר את המנוי פעיל? הביטול יוסר, והחיוב החודשי ימשיך באותו מחיר בסוף התקופה הנוכחית."
      )
    ) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/account/resume", { method: "POST" });
      const data = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !data.ok) {
        throw new Error(data.error || "לא הצלחנו לבטל את הביטול כרגע.");
      }
      router.replace("/home#subscription");
      router.refresh();
    } catch (err) {
      setError(hebrewError(err, "אין חיבור כרגע. אפשר לנסות שוב."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={resume}
        disabled={busy}
        className="rounded-full border border-emerald-700 bg-white px-6 py-3 text-base font-semibold text-emerald-900 disabled:opacity-60"
      >
        {busy ? "רגע…" : "ביטול הביטול והמשך המנוי"}
      </button>
      {error ? (
        <p role="alert" className="mt-2 text-sm font-semibold text-rose-800">
          {error}
        </p>
      ) : null}
    </div>
  );
}
