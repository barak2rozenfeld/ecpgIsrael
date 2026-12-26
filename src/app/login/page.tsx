import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import Background from "@/components/Background";
import Logo from "@/components/Logo";
import AuthForm from "@/components/AuthForm";
import Footer from "@/components/Footer";
import { safeNextPath } from "@/lib/after-login";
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
    return "הקישור מהמייל נפתח בדפדפן אחר מזה שבו בוצעה ההרשמה. אם ההרשמה נעשתה במחשב או בטלפון אחר, אפשר להתחבר כאן עם האימייל והסיסמה. אם מופיעה הודעה שהמייל עוד לא אושר, אפשר לשלוח מייל אישור חדש ולפתוח את הקישור החדש באותו דפדפן.";
  }
  if (problem === "link") {
    return "הקישור מהמייל כבר לא תקף. קישור עובד פעם אחת בלבד, לזמן מוגבל, ורק האחרון שנשלח תקף. אם זו הייתה הרשמה שעוד לא אושרה, אפשר לשלוח מייל אישור חדש. אם זה היה קישור לאיפוס סיסמה, אפשר לבקש קישור חדש.";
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

  return (
    <>
      <Background />
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
        <Link href="/" aria-label="דוח הדרכה, דף הבית">
          <Logo />
        </Link>
      </header>
      <main id="main" tabIndex={-1} className="flex-1">
        <AuthForm mode="login" linkProblem={linkProblem} notice={loginNotice(params.reason, linkProblem)} />
      </main>
      <Footer />
    </>
  );
}
