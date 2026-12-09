import type { MetadataRoute } from "next";

const paths = [
  "/",
  "/products",
  "/installation",
  "/security-audits",
  "/support",
  "/about",
  "/distributors",
  "/contact",
];

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://example.com";
  const lastModified = new Date();

  return paths.map((path) => ({
    url: new URL(path, baseUrl).toString(),
    lastModified,
    changeFrequency: path === "/" ? "weekly" : "monthly",
    priority: path === "/" ? 1 : path === "/products" ? 0.9 : 0.7,
  }));
}
