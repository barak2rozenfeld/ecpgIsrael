"use client";

import { FormEvent, useState } from "react";
import LegalCheckbox from "@/components/LegalCheckbox";

/** Approval for an account that was opened before approvals were recorded. */
export default function ApproveTerms({ nextPath }: { nextPath: string }) {
  const [approved, setApproved] = useState(false);
  const [error, setError] = useState("");
  /** A failure of the save. It is not a problem with the checkbox. */
  const [saveError, setSaveError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!approved) {
      setError("כדי להמשיך צריך לאשר את התנאים.");
      document.getElementById("approve-legal")?.focus();
      return;
    }
    setBusy(true);
    setError("");
    setSaveError("");
    try {
      const res = await fetch("/api/account/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approved: true }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as { error?: string } | null;
        setSaveError(json?.error || "שמירת האישור נכשלה. אפשר לנסות שוב.");
        setBusy(false);
        return;
      }
      // A full page load, so everything on the page knows about the approval.
      window.location.assign(nextPath);
    } catch {
      setSaveError("אין חיבור כרגע. אפשר לנסות שוב.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="mt-6">
      <LegalCheckbox
        id="approve-legal"
        checked={approved}
        onChange={(checked) => {
          setApproved(checked);
          if (checked) setError("");
        }}
        error={error}
        withRefunds
      />
      <button
        type="submit"
        disabled={busy}
        className="mt-6 w-full rounded-full gradient-bg px-6 py-3.5 text-base font-bold text-white shadow-lg shadow-violet-500/30 disabled:opacity-70"
      >
        {busy ? "שמירה…" : "אישור והמשך"}
      </button>
      {saveError ? (
        <p role="alert" className="mt-3 rounded-xl bg-rose-50 px-4 py-2.5 text-right text-sm font-semibold text-rose-800">
          {saveError}
        </p>
      ) : null}
    </form>
  );
}
