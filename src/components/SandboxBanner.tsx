import { isSandbox } from "@/lib/paddle";

export default function SandboxBanner() {
  if (!isSandbox) return null;

  return (
    <div
      role="status"
      className="border-b border-amber-200 bg-amber-50 px-5 py-3 text-center text-sm font-semibold text-amber-950"
    >
      סביבת בדיקה של Paddle (Sandbox). המחירון זהה לאתר: בסיסי ₪29 ומקצועי ₪39. אין חיוב אמיתי.
    </div>
  );
}
