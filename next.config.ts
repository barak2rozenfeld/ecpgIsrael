import type { NextConfig } from "next";
import {
  API_NO_STORE,
  HTML_PRIVATE,
  HTML_REVALIDATE,
  STATIC_REVALIDATE,
} from "./src/lib/cache-headers";
import { securityHeaders } from "./src/lib/security-headers";

const publicHtmlHeaders = [
  { key: "Cache-Control", value: HTML_REVALIDATE },
  { key: "CDN-Cache-Control", value: "no-store" },
];

const privateHtmlHeaders = [
  { key: "Cache-Control", value: HTML_PRIVATE },
  { key: "CDN-Cache-Control", value: "no-store" },
];

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    staleTimes: {
      dynamic: 0,
      // 30 seconds is the smallest value Next.js accepts.
      static: 30,
    },
  },
  async redirects() {
    return [
      {
        // One address for the site, so a sign-in is not lost between two hosts.
        source: "/:path((?!api/).*)",
        has: [{ type: "host", value: "www.ecpgisrael.space" }],
        destination: "https://ecpgisrael.space/:path",
        permanent: true,
      },
      { source: "/index.html", destination: "/", permanent: true },
      { source: "/report.html", destination: "/report", permanent: true },
      { source: "/join.html", destination: "/signup", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders(),
      },
      {
        source: "/api/:path*",
        headers: [
          { key: "Cache-Control", value: API_NO_STORE },
          { key: "CDN-Cache-Control", value: "no-store" },
        ],
      },
      {
        source: "/auth/:path*",
        headers: privateHtmlHeaders,
      },
      {
        source: "/terms",
        headers: publicHtmlHeaders,
      },
      {
        source: "/privacy",
        headers: publicHtmlHeaders,
      },
      {
        source: "/refunds",
        headers: publicHtmlHeaders,
      },
      {
        source: "/accessibility",
        headers: publicHtmlHeaders,
      },
      {
        source: "/cancel",
        headers: publicHtmlHeaders,
      },
      {
        source: "/signup",
        headers: publicHtmlHeaders,
      },
      {
        source: "/forgot-password",
        headers: publicHtmlHeaders,
      },
      {
        source: "/checkout/success",
        headers: publicHtmlHeaders,
      },
      {
        source: "/",
        headers: privateHtmlHeaders,
      },
      {
        source: "/prices",
        headers: privateHtmlHeaders,
      },
      {
        source: "/home",
        headers: privateHtmlHeaders,
      },
      {
        source: "/home/:path*",
        headers: privateHtmlHeaders,
      },
      {
        source: "/report",
        headers: privateHtmlHeaders,
      },
      {
        source: "/history",
        headers: privateHtmlHeaders,
      },
      {
        source: "/account",
        headers: privateHtmlHeaders,
      },
      {
        source: "/account/:path*",
        headers: privateHtmlHeaders,
      },
      {
        source: "/approve",
        headers: privateHtmlHeaders,
      },
      {
        source: "/org",
        headers: privateHtmlHeaders,
      },
      {
        source: "/org/:path*",
        headers: privateHtmlHeaders,
      },
      {
        source: "/manage",
        headers: privateHtmlHeaders,
      },
      {
        source: "/login",
        headers: privateHtmlHeaders,
      },
      {
        source: "/reset-password",
        headers: privateHtmlHeaders,
      },
      {
        source: "/pay",
        headers: privateHtmlHeaders,
      },
      {
        source: "/welcome",
        headers: privateHtmlHeaders,
      },
      {
        source: "/icon.svg",
        headers: [{ key: "Cache-Control", value: STATIC_REVALIDATE }],
      },
      {
        source: "/:file.svg",
        headers: [{ key: "Cache-Control", value: STATIC_REVALIDATE }],
      },
      {
        source: "/videos/:path*",
        headers: [{ key: "Cache-Control", value: STATIC_REVALIDATE }],
      },
    ];
  },
};

export default nextConfig;
