"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import Logo from "./Logo";

const publicLinks = [
  { href: "/#features", label: "יתרונות" },
  { href: "/#how", label: "איך זה עובד" },
  { href: "/#pricing", label: "מסלולים" },
  { href: "/report", label: "יצירת דוח" },
];

const signedInLinks = [
  { href: "/home", label: "האזור שלי" },
  { href: "/report", label: "מילוי דוח" },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [signedIn, setSignedIn] = useState(false);
  const [email, setEmail] = useState("");
  const [canSaveHistory, setCanSaveHistory] = useState(false);
  const [orgMember, setOrgMember] = useState(false);
  const menuId = useId();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      setSignedIn(Boolean(data.user));
      setEmail(data.user?.email ?? "");
      setAuthReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setSignedIn(Boolean(session?.user));
      setEmail(session?.user?.email ?? "");
      setAuthReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (!signedIn) {
      setCanSaveHistory(false);
      setOrgMember(false);
      return;
    }
    fetch("/api/account/plan")
      .then((res) => (res.ok ? res.json() : null))
      .then((plan: { canSaveHistory?: boolean; plan?: string } | null) => {
        setCanSaveHistory(Boolean(plan?.canSaveHistory));
        setOrgMember(plan?.plan === "org");
      })
      .catch(() => {
        setCanSaveHistory(false);
        setOrgMember(false);
      });
  }, [signedIn]);

  const links = signedIn
    ? [
        ...signedInLinks,
        ...(canSaveHistory ? [{ href: "/history", label: "הדוחות שלי" }] : []),
        ...(orgMember ? [{ href: "/org", label: "לוח ארגוני" }] : []),
      ]
    : publicLinks;

  return (
    <header className="sticky top-0 z-50">
      <div
        className={`transition-all duration-300 ${
          scrolled
            ? "bg-white/80 shadow-sm shadow-violet-900/5 backdrop-blur-xl"
            : "bg-transparent"
        }`}
      >
        <nav
          aria-label="ניווט ראשי"
          className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5"
        >
          <Link href="/" aria-label="דוח הדרכה, דף הבית">
            <Logo />
          </Link>

          <div className="hidden items-center gap-1 md:flex">
            {authReady
              ? links.map((l) => (
                  <Link
                    key={l.href}
                    href={l.href}
                    className="rounded-full px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-violet-50 hover:text-violet-800"
                  >
                    {l.label}
                  </Link>
                ))
              : null}
            {authReady && signedIn ? (
              <>
                <span className="mr-2 max-w-[12rem] truncate rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900">
                  החיבור פעיל
                  {email ? ` · ${email}` : ""}
                </span>
                <form action="/auth/signout" method="post">
                  <button
                    type="submit"
                    className="rounded-full border border-violet-200 bg-white px-5 py-2.5 text-sm font-bold text-violet-800"
                  >
                    יציאה
                  </button>
                </form>
              </>
            ) : null}
            {authReady && !signedIn ? (
              <Link
                href="/login"
                className="mr-2 rounded-full gradient-bg px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-violet-500/30 transition-transform hover:scale-[1.04]"
              >
                התחברות
              </Link>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "סגירת תפריט" : "פתיחת תפריט"}
            aria-expanded={open}
            aria-controls={menuId}
            className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-800 transition-colors hover:bg-violet-50 md:hidden"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              className="h-6 w-6"
              aria-hidden
            >
              {open ? (
                <path d="M6 6l12 12M18 6L6 18" />
              ) : (
                <path d="M4 7h16M4 12h16M4 17h16" />
              )}
            </svg>
          </button>
        </nav>

        {open && (
          <div
            id={menuId}
            className="border-t border-violet-100 bg-white/95 px-5 py-4 backdrop-blur-xl md:hidden"
          >
            <div className="flex flex-col gap-1">
              {authReady
                ? links.map((l) => (
                    <Link
                      key={l.href}
                      href={l.href}
                      onClick={() => setOpen(false)}
                      className="rounded-xl px-4 py-3 text-base font-semibold text-slate-800 transition-colors hover:bg-violet-50"
                    >
                      {l.label}
                    </Link>
                  ))
                : null}
              {authReady && signedIn ? (
                <>
                  <p className="px-4 py-2 text-sm font-semibold text-emerald-900">
                    החיבור פעיל
                    {email ? ` · ${email}` : ""}
                  </p>
                  <form action="/auth/signout" method="post">
                    <button
                      type="submit"
                      className="mt-2 w-full rounded-xl border border-violet-200 bg-white px-4 py-3 text-base font-bold text-violet-800"
                    >
                      יציאה
                    </button>
                  </form>
                </>
              ) : null}
              {authReady && !signedIn ? (
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="mt-2 rounded-xl gradient-bg px-4 py-3 text-center text-base font-bold text-white shadow-lg shadow-violet-500/30"
                >
                  התחברות
                </Link>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
