import type { Metadata } from "next";
import Link from "next/link";
import Background from "@/components/Background";
import Logo from "@/components/Logo";
import AuthForm from "@/components/AuthForm";
import Footer from "@/components/Footer";

export const metadata: Metadata = { title: "התחברות" };

export default function LoginPage() {
  return (
    <>
      <Background />
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
        <Link href="/" aria-label="דוח הדרכה — דף הבית">
          <Logo />
        </Link>
      </header>
      <main id="main" tabIndex={-1} className="flex-1">
        <AuthForm mode="login" />
      </main>
      <Footer />
    </>
  );
}
