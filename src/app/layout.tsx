import type { Metadata } from "next";
import { Heebo } from "next/font/google";
import IdleSession from "@/components/IdleSession";
import "./globals.css";
import { site } from "@/lib/site";

const heebo = Heebo({
  subsets: ["hebrew", "latin"],
  variable: "--font-heebo",
  display: "swap",
  weight: ["300", "400", "500", "600", "700", "800", "900"],
});

export const metadata: Metadata = {
  title: {
    default: `${site.name}: ${site.tagline}`,
    template: `%s · ${site.name}`,
  },
  description: site.description,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="he" dir="rtl" className={`${heebo.variable} h-full`}>
      <body className="min-h-full flex flex-col font-sans antialiased text-[color:var(--foreground)]">
        <a href="#main" className="skip-link">
          דילוג לתוכן הראשי
        </a>
        <IdleSession />
        {children}
      </body>
    </html>
  );
}
