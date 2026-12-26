import type { Metadata } from "next";
import Background from "@/components/Background";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import UnsubscribeButton from "@/components/UnsubscribeButton";

export const metadata: Metadata = {
  title: "הסרה מדיוור",
  robots: { index: false, follow: false },
};

export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ u?: string; t?: string }>;
}) {
  const { u = "", t = "" } = await searchParams;
  return (
    <>
      <Background />
      <Navbar />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-xl flex-1 px-5 py-16">
        <div className="rounded-[2rem] border border-white/80 bg-white/90 p-8 text-center shadow-xl shadow-violet-900/5">
          <h1 className="text-3xl font-extrabold text-slate-900">הסרה מדיוור</h1>
          <UnsubscribeButton userId={u} token={t} />
        </div>
      </main>
      <Footer />
    </>
  );
}
