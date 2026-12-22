import type { Metadata } from "next";
import { Suspense } from "react";
import Background from "@/components/Background";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import PayCheckout from "@/components/PayCheckout";

export const metadata: Metadata = { title: "תשלום" };

export default function PayPage() {
  return (
    <>
      <Background />
      <Navbar />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-3xl flex-1 px-5 py-16">
        <Suspense fallback={<p className="text-center text-slate-700">פותחים את הקופה…</p>}>
          <PayCheckout />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
