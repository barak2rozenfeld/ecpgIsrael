"use client";

import { useEffect, useState } from "react";
import AdminPagination, { usePagination } from "@/components/AdminPagination";

type OrgRow = {
  id: string;
  name: string;
  contactEmail: string | null;
  seatLimit: number;
  seatsUsed: number;
  active: boolean;
  createdAt: string;
};

export default function AdminOrgPanel() {
  const [orgs, setOrgs] = useState<OrgRow[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [seatLimit, setSeatLimit] = useState("5");
  const [inviteNote, setInviteNote] = useState("");
  const [mailto, setMailto] = useState("");
  const { pageItems, ...pagination } = usePagination(orgs);

  async function load() {
    const res = await fetch("/api/admin/orgs");
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || "לא ניתן לטעון ארגונים");
      return;
    }
    setOrgs(json.orgs ?? []);
  }

  useEffect(() => {
    let cancelled = false;
    async function loadOrgs() {
      try {
        const res = await fetch("/api/admin/orgs");
        const json = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setError(json.error || "לא ניתן לטעון ארגונים");
          return;
        }
        setOrgs(json.orgs ?? []);
      } catch {
        if (!cancelled) setError("לא ניתן לטעון ארגונים");
      }
    }
    void loadOrgs();
    return () => {
      cancelled = true;
    };
  }, []);

  async function createOrg(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setInviteNote("");
    setMailto("");
    try {
      const res = await fetch("/api/admin/orgs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          adminEmail,
          seatLimit: Number(seatLimit),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "יצירת הארגון נכשלה");
        return;
      }
      setName("");
      setAdminEmail("");
      setSeatLimit("5");
      setInviteNote(
        json.emailed
          ? "הארגון נוצר ונשלח מייל הזמנה לניהול הארגון."
          : "הארגון נוצר. אם המייל לא יצא, אפשר לשלוח את קישור ההרשמה ידנית."
      );
      if (json.mailto) setMailto(json.mailto);
      await load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-[2rem] border border-white/80 bg-white/85 p-6 shadow-xl shadow-violet-900/5">
      <h2 className="text-xl font-extrabold text-slate-900">ארגונים</h2>
      <p className="mt-2 text-sm text-slate-700">
        אחרי פנייה של ארגון אפשר לפתוח כאן ארגון, לקבוע מספר מקומות ולהזמין את מי שמנהל את הצוות.
      </p>
      {error ? (
        <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 font-semibold text-rose-800">
          {error}
        </p>
      ) : null}
      {inviteNote ? (
        <p role="status" className="mt-4 text-sm font-semibold text-emerald-900">
          {inviteNote}{" "}
          {mailto ? (
            <a href={mailto} className="underline-offset-2 hover:underline">
              שליחת הקישור במייל
            </a>
          ) : null}
        </p>
      ) : null}
      <form onSubmit={createOrg} className="mt-5 grid gap-4 sm:grid-cols-3">
        <label className="block text-sm font-semibold text-slate-800">
          שם הארגון
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3"
            required
          />
        </label>
        <label className="block text-sm font-semibold text-slate-800">
          אימייל לניהול הארגון
          <input
            value={adminEmail}
            onChange={(e) => setAdminEmail(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3"
            dir="ltr"
            type="email"
            required
          />
        </label>
        <label className="block text-sm font-semibold text-slate-800">
          מספר מקומות
          <input
            type="number"
            min={1}
            value={seatLimit}
            onChange={(e) => setSeatLimit(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3"
            required
          />
        </label>
        <button
          type="submit"
          disabled={busy}
          className="rounded-xl gradient-bg px-5 py-3 font-bold text-white disabled:opacity-60 sm:col-span-3"
        >
          יצירת ארגון
        </button>
      </form>
      <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200">
        <table className="min-w-full text-right text-sm">
          <thead className="bg-slate-50 text-slate-700">
            <tr>
              <th scope="col" className="px-3 py-3">שם</th>
              <th scope="col" className="px-3 py-3">אימייל</th>
              <th scope="col" className="px-3 py-3">מקומות</th>
              <th scope="col" className="px-3 py-3">גישה</th>
            </tr>
          </thead>
          <tbody>
            {orgs.length === 0 ? (
              <tr>
                <td className="px-3 py-6 text-center text-slate-600" colSpan={4}>
                  אין ארגונים עדיין.
                </td>
              </tr>
            ) : null}
            {pageItems.map((org) => (
              <tr key={org.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="px-3 py-3 font-bold">{org.name}</td>
                <td className="px-3 py-3 text-right" dir="ltr">{org.contactEmail || "אין"}</td>
                <td className="px-3 py-3">
                  {org.seatsUsed} מתוך {org.seatLimit}
                </td>
                <td className="px-3 py-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      setError("");
                      try {
                        const res = await fetch("/api/admin/orgs", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ id: org.id, active: !org.active }),
                        });
                        const json = await res.json();
                        if (!res.ok) {
                          setError(json.error || "עדכון הגישה נכשל");
                          return;
                        }
                        await load();
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="font-semibold text-violet-800 hover:underline disabled:opacity-60"
                  >
                    {org.active ? "פעילה, אפשר לסגור" : "סגורה, אפשר לפתוח"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <AdminPagination label="דפדוף ברשימת הארגונים" {...pagination} />
    </section>
  );
}
