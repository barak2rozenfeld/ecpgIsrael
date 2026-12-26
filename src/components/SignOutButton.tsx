"use client";

import { useRef, useState, type FormEvent } from "react";
import { clearPrivateBrowserData } from "@/lib/local-drafts";
import { discardUnsavedWork, flushUnsavedWork } from "@/lib/unsaved-work";

/**
 * Save the open report, remove every private text from this browser, and only
 * then sign out. Without JavaScript the form still signs out.
 */
export default function SignOutButton({ className }: { className: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    const saved = await flushUnsavedWork(6000);
    if (
      !saved &&
      !window.confirm(
        "יש טקסט שעדיין לא נשמר באתר או לא הורד, והוא יימחק מהדפדפן ביציאה. לצאת בכל זאת?"
      )
    ) {
      setBusy(false);
      return;
    }
    discardUnsavedWork();
    clearPrivateBrowserData();
    // submit() does not run this handler again.
    formRef.current?.submit();
  }

  return (
    <form ref={formRef} action="/auth/signout" method="post" onSubmit={onSubmit}>
      <button type="submit" disabled={busy} className={className}>
        {busy ? "יציאה…" : "יציאה"}
      </button>
    </form>
  );
}
