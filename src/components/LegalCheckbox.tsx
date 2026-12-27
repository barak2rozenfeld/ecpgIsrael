"use client";

import Link from "next/link";
import SignaturePad from "@/components/SignaturePad";

const linkCls = "font-semibold text-violet-800 underline underline-offset-2";

/** One required approval of the terms and the privacy policy. */
export default function LegalCheckbox({
  id,
  checked,
  onChange,
  error,
  withRefunds = false,
  requireSignature = false,
  signature = null,
  onSignatureChange,
  signatureError,
}: {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string;
  /** Before a payment the refund policy is part of what is approved. */
  withRefunds?: boolean;
  /** Also asks for a drawn signature below the checkbox. */
  requireSignature?: boolean;
  signature?: string | null;
  onSignatureChange?: (dataUrl: string | null) => void;
  signatureError?: string;
}) {
  const errorId = `${id}-error`;
  return (
    <div className="text-right">
      <div className="flex items-start gap-3">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          required
          aria-required="true"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className="mt-0.5 h-6 w-6 shrink-0 rounded border-slate-400 accent-violet-700"
        />
        <div className="text-sm leading-6 text-slate-700">
          <label htmlFor={id} className="font-semibold text-slate-900">
            {withRefunds
              ? "קראתי ואישרתי את תנאי השימוש, את מדיניות הפרטיות ואת מדיניות ההחזרים"
              : "קראתי ואישרתי את תנאי השימוש ואת מדיניות הפרטיות"}
            <span aria-hidden="true"> *</span>
            <span className="sr-only"> (חובה)</span>
          </label>
          <p className="mt-1">
            <Link href="/terms" target="_blank" className={linkCls}>
              תנאי שימוש<span className="sr-only"> (נפתח בחלון חדש)</span>
            </Link>
            {" · "}
            <Link href="/privacy" target="_blank" className={linkCls}>
              מדיניות פרטיות<span className="sr-only"> (נפתח בחלון חדש)</span>
            </Link>
            {withRefunds ? (
              <>
                {" · "}
                <Link href="/refunds" target="_blank" className={linkCls}>
                  מדיניות החזרים<span className="sr-only"> (נפתח בחלון חדש)</span>
                </Link>
              </>
            ) : null}
          </p>
        </div>
      </div>
      {error ? (
        <p id={errorId} role="alert" className="mt-3 rounded-xl bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-800">
          {error}
        </p>
      ) : null}
      {requireSignature ? (
        <div className="mt-4">
          <SignaturePad
            id={`${id}-signature`}
            value={signature ?? null}
            onChange={(dataUrl) => onSignatureChange?.(dataUrl)}
            error={signatureError}
          />
        </div>
      ) : null}
    </div>
  );
}
