import type { Metadata } from "next";
import Background from "@/components/Background";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PricingSection from "@/components/PricingSection";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  alternates: { canonical: "/prices" },
  title: "מחירון",
  description: `מסלולי המנוי והמחירים של ${site.name}: דוחות הדרכה למדריכות ולמדריכים בגיל הרך.`,
};

export default async function PricesPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string }>;
}) {
  const params = await searchParams;
  const fromSignup = params.from === "signup";
  return (
    <>
      <Background />
      <Navbar />
      <main id="main" tabIndex={-1} className="flex-1 pt-6">
        <h1 className="mx-auto max-w-6xl px-5 pt-8 text-center text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          מחירון
        </h1>
        {fromSignup ? (
          <p
            role="status"
            className="mx-auto mt-4 max-w-md rounded-xl bg-amber-50 px-4 py-2.5 text-center text-sm font-semibold text-amber-950"
          >
            לא נמצא תשלום או הזמנה לארגון עבור האימייל שהוזן. אפשר לבחור מסלול, לשלם, ואז לחזור ולהירשם עם אותו אימייל.
          </p>
        ) : null}
        <PricingSection />
      </main>
      <Footer />
    </>
  );
}
