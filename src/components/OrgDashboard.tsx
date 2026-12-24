"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type OrgRole = "admin" | "guide";

type Dashboard = {
  membership: {
    orgId: string;
    orgName: string;
    role: OrgRole;
    seatLimit: number;
  };
  members: {
    id: string;
    email: string;
    fullName: string;
    role: OrgRole;
    reportCount: number;
  }[];
  invites: {
    id: string;
    email: string;
    role: OrgRole;
    createdAt: string;
  }[];
  reports: {
    id: string;
    userId: string;
    instructorName: string;
    kindergartenName: string;
    reportDate: string;
    createdAt: string;
  }[];
};

function roleLabel(role: OrgRole) {
  return role === "admin" ? "ניהול הארגון" : "צוות הדרכה";
}

export default function OrgDashboard() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<OrgRole>("guide");
  const [busy, setBusy] = useState(false);
  const [inviteNote, setInviteNote] = useState("");
  const [mailto, setMailto] = useState("");

  async function load() {
    const res = await fetch("/api/org");
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || "לא ניתן לטעון את לוח הבקרה");
      return;
    }
    setData(json);
  }

  useEffect(() => {
    let cancelled = false;
    async function loadDashboard() {
      try {
        const res = await fetch("/api/org");
        const json = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setError(json.error || "לא ניתן לטעון את לוח הבקרה");
          return;
        }
        setData(json);
      } catch {
        if (!cancelled) setError("לא ניתן לטעון את לוח הבקרה");
      }
    }
    void loadDashboard();
    return () => {
      cancelled = true;
    };
  }, []);

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setInviteNote("");
    setMailto("");
    try {
      const res = await fetch("/api/org/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, role }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "ההזמנה נכשלה");
        return;
      }
      setEmail("");
      setInviteNote(
        json.emailed
          ? "נשלח מייל הזמנה לכתובת שהוזנה."
          : "ההזמנה נשמרה. אם המייל לא יצא, אפשר לשלוח את הקישור ידנית."
      );
      if (json.mailto) setMailto(json.mailto);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function cancelInvite(id: string) {
    const confirmed = window.confirm("לבטל את ההזמנה?");
    if (!confirmed) return;
    setBusy(true);
    try {
      const res = await fetch("/api/org/invites", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const json = await res.json();
      if (!res.ok) setError(json.error || "ביטול ההזמנה נכשל");
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function changeRole(userId: string, nextRole: OrgRole) {
    const confirmed = window.confirm(
      nextRole === "admin"
        ? "להעביר את החשבון לניהול הארגון?"
        : "להעביר את החשבון לצוות ההדרכה?"
    );
    if (!confirmed) return;
    setBusy(true);
    try {
      const res = await fetch("/api/org/members", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, role: nextRole }),
      });
      const json = await res.json();
      if (!res.ok) setError(json.error || "עדכון ההרשאה נכשל");
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function removeMember(userId: string) {
    const confirmed = window.confirm("להסיר את החשבון מהארגון?");
    if (!confirmed) return;
    setBusy(true);
    try {
      const res = await fetch("/api/org/members", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      const json = await res.json();
      if (!res.ok) setError(json.error || "הסרת החשבון נכשלה");
      await load();
    } finally {
      setBusy(false);
    }
  }

  if (error && !data) {
    return (
      <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 font-semibold text-rose-800">
        {error}
      </p>
    );
  }
  if (!data) return <p role="status">טעינת לוח הבקרה</p>;

  const isAdmin = data.membership.role === "admin";
  const seatsUsed = data.members.length + data.invites.length;

  return (
    <div className="space-y-8">
      {error ? (
        <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 font-semibold text-rose-800">
          {error}
        </p>
      ) : null}

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl bg-violet-50 px-4 py-3">
          <p className="text-sm font-semibold text-violet-800">הארגון</p>
          <p className="mt-1 text-lg font-bold text-slate-900">{data.membership.orgName}</p>
        </div>
        <div className="rounded-2xl bg-violet-50 px-4 py-3">
          <p className="text-sm font-semibold text-violet-800">ההרשאה בחשבון</p>
          <p className="mt-1 text-lg font-bold text-slate-900">{roleLabel(data.membership.role)}</p>
        </div>
        <div className="rounded-2xl bg-violet-50 px-4 py-3">
          <p className="text-sm font-semibold text-violet-800">
            {isAdmin ? "מקומות בצוות" : "חברי צוות"}
          </p>
          <p className="mt-1 text-lg font-bold text-slate-900">
            {isAdmin
              ? `${seatsUsed} מתוך ${data.membership.seatLimit}`
              : String(data.members.length)}
          </p>
        </div>
      </section>

      {isAdmin ? (
        <section className="rounded-[2rem] border border-white/80 bg-white/85 p-6 shadow-xl shadow-violet-900/5">
          <h2 className="text-xl font-extrabold text-slate-900">הזמנת צוות</h2>
          <p className="mt-2 text-sm text-slate-700">
            אחרי ההזמנה אפשר להירשם עם אותו אימייל, בלי תשלום אישי. אם כבר יש חשבון, תופיע הזמנה לאישור באזור האישי.
          </p>
          {inviteNote ? (
            <p role="status" className="mt-3 text-sm font-semibold text-emerald-900">
              {inviteNote}{" "}
              {mailto ? (
                <a href={mailto} className="underline-offset-2 hover:underline">
                  שליחת הקישור במייל
                </a>
              ) : null}
            </p>
          ) : null}
          <form onSubmit={invite} className="mt-5 grid gap-4 sm:grid-cols-3">
            <label className="block text-sm font-semibold text-slate-800 sm:col-span-2">
              אימייל
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3"
                dir="ltr"
                type="email"
                required
              />
            </label>
            <label className="block text-sm font-semibold text-slate-800">
              הרשאה
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as OrgRole)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3"
              >
                <option value="guide">צוות הדרכה</option>
                <option value="admin">ניהול הארגון</option>
              </select>
            </label>
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl gradient-bg px-5 py-3 font-bold text-white disabled:opacity-60 sm:col-span-3"
            >
              שליחת הזמנה
            </button>
          </form>
        </section>
      ) : null}

      <section className="rounded-[2rem] border border-white/80 bg-white/85 p-6 shadow-xl shadow-violet-900/5">
        <h2 className="text-xl font-extrabold text-slate-900">הצוות</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full text-right text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-600">
                <th className="px-3 py-2">שם</th>
                {isAdmin ? <th className="px-3 py-2">אימייל</th> : null}
                <th className="px-3 py-2">הרשאה</th>
                {isAdmin ? <th className="px-3 py-2">דוחות</th> : null}
                {isAdmin ? <th className="px-3 py-2">פעולה</th> : null}
              </tr>
            </thead>
            <tbody>
              {data.members.map((member) => (
                <tr key={member.id} className="border-b border-slate-100">
                  <td className="px-3 py-3">{member.fullName || "אין"}</td>
                  {isAdmin ? (
                    <td className="px-3 py-3" dir="ltr">{member.email}</td>
                  ) : null}
                  <td className="px-3 py-3">{roleLabel(member.role)}</td>
                  {isAdmin ? (
                    <td className="px-3 py-3">{member.reportCount}</td>
                  ) : null}
                  {isAdmin ? (
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            changeRole(member.id, member.role === "admin" ? "guide" : "admin")
                          }
                          className="font-semibold text-violet-800 hover:underline"
                        >
                          {member.role === "admin" ? "העברה לצוות הדרכה" : "העברה לניהול"}
                        </button>
                        <button
                          type="button"
                          onClick={() => removeMember(member.id)}
                          className="font-semibold text-rose-800 hover:underline"
                        >
                          הסרה
                        </button>
                      </div>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {isAdmin && data.invites.length > 0 ? (
        <section className="rounded-[2rem] border border-white/80 bg-white/85 p-6 shadow-xl shadow-violet-900/5">
          <h2 className="text-xl font-extrabold text-slate-900">הזמנות פתוחות</h2>
          <ul className="mt-4 space-y-3">
            {data.invites.map((invite) => (
              <li
                key={invite.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-violet-50 px-4 py-3"
              >
                <span>
                  <span dir="ltr">{invite.email}</span>
                  {" · "}
                  {roleLabel(invite.role)}
                </span>
                <button
                  type="button"
                  onClick={() => cancelInvite(invite.id)}
                  className="font-semibold text-rose-800 hover:underline"
                >
                  ביטול ההזמנה
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="rounded-[2rem] border border-white/80 bg-white/85 p-6 shadow-xl shadow-violet-900/5">
        <h2 className="text-xl font-extrabold text-slate-900">דוחות הצוות</h2>
        {data.reports.length === 0 ? (
          <p className="mt-3 text-sm text-slate-700">עדיין אין דוחות שמורים בארגון.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-right text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600">
                  <th className="px-3 py-2">מעון</th>
                  <th className="px-3 py-2">מילוי הדוח</th>
                  <th className="px-3 py-2">תאריך</th>
                  <th className="px-3 py-2">פתיחה</th>
                </tr>
              </thead>
              <tbody>
                {data.reports.map((report) => (
                  <tr key={report.id} className="border-b border-slate-100">
                    <td className="px-3 py-3">{report.kindergartenName || "אין"}</td>
                    <td className="px-3 py-3">{report.instructorName || "אין"}</td>
                    <td className="px-3 py-3">{report.reportDate || "אין"}</td>
                    <td className="px-3 py-3">
                      <Link
                        href={`/org/reports/${report.id}`}
                        className="font-semibold text-violet-800 hover:underline"
                      >
                        פתיחת הדוח
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
