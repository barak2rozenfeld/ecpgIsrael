import type { Metadata } from "next";
import Link from "next/link";
import Background from "@/components/Background";
import Logo from "@/components/Logo";
import AuthForm from "@/components/AuthForm";

export const metadata: Metadata = { title: "התחברות" };

export default function LoginPage() {
  return (
    <>
      <Background />
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
        <Link href="/" aria-label="רצף — דף הבית">
          <Logo />
        </Link>
      </header>
      <main className="flex-1">
        <AuthForm mode="login" />
      </main>
    </>
  );
}
