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

export default function PricesPage() {
  return (
    <>
      <Background />
      <Navbar />
      <main id="main" tabIndex={-1} className="flex-1 pt-6">
        <h1 className="mx-auto max-w-6xl px-5 pt-8 text-center text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          מחירון
        </h1>
        <PricingSection />
      </main>
      <Footer />
    </>
  );
}
