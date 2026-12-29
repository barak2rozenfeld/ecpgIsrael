"use client";

import { hebrewError } from "@/lib/hebrew-error";
import { useRouter } from "next/navigation";
import { useState } from "react";

function formatPreview(preview: {
  action: "charge" | "credit" | null;
  amount: string;
  currencyCode: string;
}) {
  const value = Number(preview.amount) / 100;
  const formatted = new Intl.NumberFormat("he-IL", {
    style: "currency",
    currency: preview.currencyCode || "ILS",
  }).format(Number.isFinite(value) ? value : 0);
  if (preview.action === "charge") return `החיוב היחסי עכשיו: ${formatted}.`;
  if (preview.action === "credit") return `הזיכוי היחסי עכשיו: ${formatted}.`;
  return "לא צפוי חיוב או זיכוי מיידי.";
}

export default function ChangePlanButtons({
  currentPlan,
}: {
  currentPlan: "basic" | "guide";
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const nextPlan = currentPlan === "basic" ? "guide" : "basic";
  const label =
    nextPlan === "guide" ? "שדרוג למסלול מקצועי" : "מעבר למסלול בסיסי";

  async function changePlan() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const previewResponse = await fetch("/api/account/plan-change", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: nextPlan, preview: true }),
      });
      const previewData = (await previewResponse.json()) as {
        ok?: boolean;
        error?: string;
        preview?: {
          action: "charge" | "credit" | null;
          amount: string;
          currencyCode: string;
        };
      };
      if (!previewResponse.ok || !previewData.ok || !previewData.preview) {
        throw new Error(previewData.error || "preview failed");
      }

      const confirmed = window.confirm(
        `${
          nextPlan === "guide"
            ? "לשדרג למסלול מקצועי?"
            : "לעבור למסלול בסיסי? היכולות המקצועיות ייסגרו."
        } ${formatPreview(previewData.preview)}`
      );
      if (!confirmed) return;

      const response = await fetch("/api/account/plan-change", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: nextPlan }),
      });
      const data = (await response.json()) as { ok?: boolean; error?: string; pending?: boolean };
      if (!response.ok || !data.ok) {
        throw new Error(data.error || "plan change failed");
      }
      if (data.pending) {
        setNotice("המסלול הוחלף. העדכון יופיע כאן תוך כמה דקות, ואין צורך לשלם שוב.");
      }
      router.refresh();
    } catch (err) {
      setError(hebrewError(err, "לא הצלחנו לשנות את המסלול כרגע."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={changePlan}
        disabled={busy}
        className="rounded-full border border-violet-200 bg-white px-6 py-3 text-base font-semibold text-violet-800 disabled:opacity-60"
      >
        {busy ? "עדכון המסלול" : label}
      </button>
      {notice ? (
        <p role="status" className="mt-2 text-sm font-semibold text-emerald-800">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-2 text-sm font-semibold text-rose-800">
          {error}
        </p>
      ) : null}
    </div>
  );
}
