"use client";

import { hebrewError } from "@/lib/hebrew-error";
import { useState } from "react";

export default function UnsubscribeButton({
  userId,
  token,
}: {
  userId: string;
  token: string;
}) {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState("");

  async function remove() {
    setState("busy");
    setError("");
    try {
      const response = await fetch("/api/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ u: userId, t: token }),
      });
      const data = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !data.ok) throw new Error(data.error || "ההסרה נכשלה.");
      setState("done");
    } catch (err) {
      setError(hebrewError(err, "אין חיבור כרגע. אפשר לנסות שוב."));
      setState("idle");
    }
  }

  if (state === "done") {
    return (
      <p role="status" className="mt-6 rounded-xl bg-emerald-50 px-4 py-3 font-semibold text-emerald-900">
        הוסרתם מהדיוור. לא יישלחו עוד עדכונים שיווקיים לכתובת הזו.
      </p>
    );
  }

  return (
    <div className="mt-6">
      <p className="text-slate-700">
        בלחיצה על הכפתור לא יישלחו עוד עדכונים והטבות לאימייל. מיילים על החשבון ועל התשלום
        ימשיכו להישלח.
      </p>
      <button
        type="button"
        onClick={remove}
        disabled={state === "busy" || !userId || !token}
        className="mt-5 rounded-full gradient-bg px-7 py-3.5 font-bold text-white disabled:opacity-60"
      >
        {state === "busy" ? "רגע…" : "להסיר אותי מהדיוור"}
      </button>
      {error ? (
        <p role="alert" className="mt-3 text-sm font-semibold text-rose-800">
          {error}
        </p>
      ) : null}
    </div>
  );
}
