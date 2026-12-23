import type { Metadata } from "next";
import Link from "next/link";
import Background from "@/components/Background";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";

export const metadata: Metadata = {
  title: "הדף לא נמצא",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <>
      <Background />
      <Navbar />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-3xl flex-1 px-5 py-16">
        <div className="rounded-[2rem] border border-white/80 bg-white/85 p-8 shadow-xl shadow-violet-900/5">
          <h1 className="text-3xl font-extrabold text-slate-900">הדף לא נמצא</h1>
          <p className="mt-3 text-slate-700">
            הכתובת הזו לא קיימת באתר. אפשר לחזור לדף הבית או לבחור מסלול.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/"
              className="rounded-full gradient-bg px-6 py-3 text-base font-bold text-white shadow-lg shadow-violet-500/30"
            >
              לדף הבית
            </Link>
            <Link
              href="/prices"
              className="rounded-full border border-violet-200 bg-white px-6 py-3 text-base font-semibold text-violet-800"
            >
              למסלולים
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
