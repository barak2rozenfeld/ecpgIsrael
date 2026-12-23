import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import Background from "@/components/Background";
import Logo from "@/components/Logo";
import AuthForm from "@/components/AuthForm";
import Footer from "@/components/Footer";
import { AFTER_LOGIN_PATH } from "@/lib/after-login";
import { getUser } from "@/lib/supabase/user";

export const metadata: Metadata = { title: "התחברות" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reason?: string }>;
}) {
  const user = await getUser();
  const params = await searchParams;
  if (user) {
    redirect(params.next && params.next.startsWith("/") ? params.next : AFTER_LOGIN_PATH);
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
        <AuthForm
          mode="login"
          notice={
            params.reason === "idle"
              ? "החיבור נותק בגלל חוסר פעילות. אפשר להתחבר שוב."
              : undefined
          }
        />
      </main>
      <Footer />
    </>
  );
}
