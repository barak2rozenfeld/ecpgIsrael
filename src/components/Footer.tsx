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
          <p className="mt-4 max-w-sm text-sm leading-6 text-slate-600">
            {site.description}
          </p>
        </div>

        <div>
          <h3 className="text-sm font-bold text-slate-900">ניווט</h3>
          <ul className="mt-4 space-y-2 text-sm text-slate-600">
            <li>
              <Link href="/" className="hover:text-violet-700">
                דף הבית
              </Link>
            </li>
            <li>
              <Link href="/report" className="hover:text-violet-700">
                יצירת דוח
              </Link>
            </li>
            <li>
              <Link href="/accessibility" className="hover:text-violet-700">
                הצהרת נגישות
              </Link>
            </li>
            <li>
              <Link href="/privacy" className="hover:text-violet-700">
                מדיניות פרטיות
              </Link>
            </li>
          </ul>
        </div>

        {hasContact && (
          <div>
            <h3 className="text-sm font-bold text-slate-900">יצירת קשר</h3>
            <ul className="mt-4 space-y-2 text-sm text-slate-600">
              {site.email && (
                <li>
                  <a
                    href={`mailto:${site.email}`}
                    className="hover:text-violet-700"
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
                    className="hover:text-violet-700"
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
                    className="hover:text-violet-700"
                  >
                    וואטסאפ
                  </a>
                </li>
              )}
            </ul>
          </div>
        )}
      </div>

      <div className="border-t border-violet-100 py-5 text-center text-xs text-slate-500">
        © {year} {site.name}. כל הזכויות שמורות.
      </div>
    </footer>
  );
}
