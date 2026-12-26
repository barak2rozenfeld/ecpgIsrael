import type { Metadata } from "next";
import { Heebo } from "next/font/google";
import Script from "next/script";
import DeploymentGuard from "@/components/DeploymentGuard";
import HebrewValidation from "@/components/HebrewValidation";
import HiliAssistant from "@/components/HiliAssistant";
import IdleSession from "@/components/IdleSession";
import { DEPLOY_RECOVERY_SCRIPT } from "@/lib/deploy-recovery";
import "./globals.css";
import { site } from "@/lib/site";

const heebo = Heebo({
  subsets: ["hebrew", "latin"],
  variable: "--font-heebo",
  display: "swap",
  weight: ["300", "400", "500", "600", "700", "800", "900"],
});

export const metadata: Metadata = {
  // The share preview and the icons need full addresses.
  metadataBase: new URL("https://ecpgisrael.space"),
  openGraph: {
    type: "website",
    locale: "he_IL",
    siteName: site.name,
    title: `${site.name}: ${site.tagline}`,
    description: site.description,
  },
  twitter: { card: "summary_large_image" },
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
    <html
      lang="he"
      dir="rtl"
      className={`${heebo.variable} h-full`}
      data-app-version={site.version}
    >
      <body className="min-h-full flex flex-col font-sans antialiased text-[color:var(--foreground)]">
        <Script
          id="deploy-recovery"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: DEPLOY_RECOVERY_SCRIPT }}
        />
        <a href="#main" className="skip-link">
          דילוג לתוכן הראשי
        </a>
        <DeploymentGuard />
        <IdleSession />
        <HebrewValidation />
        {children}
        <HiliAssistant />
      </body>
    </html>
  );
}
