import Link from "next/link";
import Logo from "./Logo";
import { site, whatsappLink, hasContact } from "@/lib/site";

export default function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="mt-24 border-t border-violet-100 bg-white/70 backdrop-blur-sm">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div className="lg:col-span-2">
          <Logo />
          <p className="mt-4 max-w-sm text-sm leading-6 text-slate-700">
            {site.description}
          </p>
        </div>

        <nav aria-label="ניווט תחתון">
          <h2 className="text-sm font-bold text-slate-900">ניווט</h2>
          <ul className="mt-4 space-y-2 text-sm text-slate-700">
            <li>
              <Link href="/" className="underline-offset-2 hover:text-violet-800 hover:underline">
                דף הבית
              </Link>
            </li>
            <li>
              <Link href="/report" className="underline-offset-2 hover:text-violet-800 hover:underline">
                יצירת דוח
              </Link>
            </li>
            <li>
              <Link href="/prices" className="underline-offset-2 hover:text-violet-800 hover:underline">
                מחירון
              </Link>
            </li>
            <li>
              <Link href="/terms" className="underline-offset-2 hover:text-violet-800 hover:underline">
                תנאי שימוש
              </Link>
            </li>
            <li>
              <Link href="/privacy" className="underline-offset-2 hover:text-violet-800 hover:underline">
                מדיניות פרטיות
              </Link>
            </li>
            <li>
              <Link href="/refunds" className="underline-offset-2 hover:text-violet-800 hover:underline">
                החזרים וביטולים
              </Link>
            </li>
            <li>
              <Link href="/cancel" className="font-bold text-violet-800 underline underline-offset-2">
                ביטול עסקה
              </Link>
            </li>
            <li>
              <Link href="/accessibility" className="underline-offset-2 hover:text-violet-800 hover:underline">
                הצהרת נגישות
              </Link>
            </li>
          </ul>
        </nav>

        {hasContact && (
          <div>
            <h2 className="text-sm font-bold text-slate-900">יצירת קשר</h2>
            <ul className="mt-4 space-y-2 text-sm text-slate-700">
              {site.email && (
                <li>
                  <a
                    href={`mailto:${site.email}`}
                    className="underline-offset-2 hover:text-violet-800 hover:underline"
                    dir="ltr"
                  >
                    {site.email}
                  </a>
                </li>
              )}
              {site.phone && (
                <li>
                  <a
                    href={`tel:${site.phone.replace(/-/g, "")}`}
                    className="underline-offset-2 hover:text-violet-800 hover:underline"
                    dir="ltr"
                  >
                    {site.phone}
                  </a>
                </li>
              )}
              {whatsappLink && (
                <li>
                  <a
                    href={whatsappLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline-offset-2 hover:text-violet-800 hover:underline"
                  >
                    וואטסאפ
                    <span className="sr-only"> (נפתח בחלון חדש)</span>
                  </a>
                </li>
              )}
            </ul>
          </div>
        )}
      </div>

      <div className="border-t border-violet-100 py-5 text-center text-xs text-slate-600">
        © {year} {site.name}. כל הזכויות שמורות.
        <span className="mx-2" aria-hidden="true">
          ·
        </span>
        <span>
          גרסה{" "}
          <span dir="ltr">{site.version}</span>
        </span>
      </div>
    </footer>
  );
}
