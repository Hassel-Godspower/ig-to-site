import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.BASE_URL ||
    "https://highvaluesolutions.net";

  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/business`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/professionals`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/how-to-export`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/privacy`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/terms`, changeFrequency: "yearly", priority: 0.3 },
  ];
}
