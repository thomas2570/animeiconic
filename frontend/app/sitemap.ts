import type { MetadataRoute } from "next";
import { getBackendApiUrl, getSiteUrl } from "@/lib/serverApi";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    "",
    "/donghua",
    "/schedule",
    "/trending",
    "/az-list",
    "/tencent",
    "/youku",
    "/genres",
    "/about",
  ].map((route) => ({
    url: `${siteUrl}${route}`,
    lastModified: now,
    changeFrequency: route === "" || route === "/schedule" ? "hourly" : "daily",
    priority: route === "" ? 1.0 : 0.8,
  }));

  try {
    const apiUrl = getBackendApiUrl();
    const res = await fetch(`${apiUrl}/anime?limit=500`, {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) return staticRoutes;

    const data = await res.json();
    const animeList = Array.isArray(data?.animeList) ? data.animeList : [];

    const animeRoutes: MetadataRoute.Sitemap = animeList
      .filter((a: any) => a?.slug)
      .map((a: any) => ({
        url: `${siteUrl}/anime/${a.slug}`,
        lastModified: a.updatedAt ? new Date(a.updatedAt) : now,
        changeFrequency: a.status === "Ongoing" ? "daily" : "weekly",
        priority: 0.7,
      }));

    return [...staticRoutes, ...animeRoutes];
  } catch {
    return staticRoutes;
  }
}
