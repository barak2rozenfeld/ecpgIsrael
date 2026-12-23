import type { MetadataRoute } from "next";

const siteUrl = "https://ecpgisrael.space";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = [
    "",
    "/prices",
    "/login",
    "/signup",
    "/welcome",
    "/terms",
    "/privacy",
    "/refunds",
    "/accessibility",
    "/forgot-password",
  ];

  return pages.map((path) => ({
    url: `${siteUrl}${path || "/"}`,
    lastModified: new Date(),
    changeFrequency: path === "" || path === "/prices" ? "weekly" : "monthly",
    priority: path === "" ? 1 : path === "/prices" ? 0.8 : 0.5,
  }));
}
