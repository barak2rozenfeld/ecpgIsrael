"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function OrgInviteBanner({
  orgName,
  roleLabel,
}: {
  orgName: string;
  roleLabel: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function accept() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/org/invites/accept", { method: "POST" });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "אישור ההזמנה נכשל");
        return;
      }
      router.refresh();
    } catch {
      setError("אישור ההזמנה נכשל");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6 rounded-2xl bg-violet-50 px-5 py-4">
      <p className="font-semibold text-slate-900">
        יש הזמנה פתוחה לארגון {orgName}, בהרשאת {roleLabel}.
      </p>
      <p className="mt-2 text-sm text-slate-700">
        השיוך לארגון יתבצע רק אחרי אישור. אם יש מנוי אישי פעיל, הוא ממשיך להתחייב עד שמבטלים אותו באזור שלי.
      </p>
      <button
        type="button"
        onClick={accept}
        disabled={busy}
        className="mt-4 rounded-full gradient-bg px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60"
      >
        {busy ? "אישור" : "אישור ההזמנה"}
      </button>
      {error ? (
        <p role="alert" className="mt-2 text-sm font-semibold text-rose-800">
          {error}
        </p>
      ) : null}
    </div>
  );
}
