import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import Background from "@/components/Background";
import Logo from "@/components/Logo";
import AuthForm from "@/components/AuthForm";
import Footer from "@/components/Footer";
import { safeNextPath } from "@/lib/after-login";
import { buyablePlan } from "@/lib/plan-choice";
import { getUser } from "@/lib/supabase/user";

export const metadata: Metadata = {
  title: "התחברות",
  robots: { index: false, follow: false },
};

function loginNotice(reason?: string, problem?: string | null) {
  if (reason === "idle") {
    return "החיבור נותק בגלל חוסר פעילות. אם הדוח לא נשמר באתר, הטקסט נשמר בדפדפן הזה, ואחרי ההתחברות אפשר לשחזר אותו במסך הדוח.";
  }
  if (problem === "other_browser") {
    return "הקישור מהמייל נפתח בדפדפן אחר. אפשר להתחבר כאן עם האימייל והסיסמה, או להיכנס עם קוד לאימייל.";
  }
  if (problem === "link") {
    return "הקישור מהמייל כבר לא תקף. קישור עובד פעם אחת בלבד, לזמן מוגבל. אפשר להיכנס עם קוד לאימייל, או לבקש קישור חדש לאיפוס סיסמה.";
  }
  return undefined;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reason?: string; error?: string }>;
}) {
  const user = await getUser();
  const params = await searchParams;
  const linkProblem =
    params.error === "other_browser" || params.error === "link"
      ? params.error
      : null;
  if (user) {
    redirect(safeNextPath(params.next));
  }
  // The chosen plan is kept when moving from the password to the emailed code.
  const plan = buyablePlan(/^\/checkout\?plan=(\w+)$/.exec(params.next ?? "")?.[1]);
  const codeHref = plan ? `/signup?plan=${plan.id}` : "/signup";

  return (
    <>
      <Background />
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
        <Link href="/" aria-label="דוח הדרכה, דף הבית">
          <Logo />
        </Link>
      </header>
      <main id="main" tabIndex={-1} className="flex-1">
        <AuthForm notice={loginNotice(params.reason, linkProblem)} codeHref={codeHref} />
      </main>
      <Footer />
    </>
  );
}
