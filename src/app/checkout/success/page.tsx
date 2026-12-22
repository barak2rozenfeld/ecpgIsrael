import type { Metadata } from "next";
import Link from "next/link";
import Background from "@/components/Background";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";

export const metadata: Metadata = { title: "התשלום התקבל" };

export default function CheckoutSuccessPage() {
  return (
    <>
      <Background />
      <Navbar />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-3xl flex-1 px-5 py-16">
        <div className="rounded-[2rem] border border-white/80 bg-white/85 p-8 text-center shadow-xl shadow-violet-900/5">
          <h1 className="text-3xl font-extrabold text-slate-900">התשלום התקבל</h1>
          <p className="mt-4 text-slate-700">
            אפשר להמשיך להרשמה עם אותו אימייל שבו שילמתן, ואז למלא את דוח ההדרכה.
          </p>
          <Link
            href="/signup"
            className="mt-8 inline-flex rounded-full gradient-bg px-6 py-3.5 text-base font-bold text-white shadow-lg shadow-violet-500/30"
          >
            להרשמה
          </Link>
        </div>
      </main>
      <Footer />
    </>
  );
}
