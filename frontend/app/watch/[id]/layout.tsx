import type { Metadata } from "next";
import { getBackendApiUrl } from "@/lib/serverApi";

type Props = {
  params: Promise<{ id: string }>;
  children: React.ReactNode;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;

  try {
    const apiUrl = getBackendApiUrl();
    const epRes = await fetch(`${apiUrl}/episodes/single/${encodeURIComponent(id)}`, {
      next: { revalidate: 1800 },
      signal: AbortSignal.timeout(3000),
    });

    if (epRes.ok) {
      const ep = await epRes.json();
      let animeTitle = "";
      let poster = ep?.thumbnail || "";

      if (ep?.animeId) {
        try {
          const animeRes = await fetch(`${apiUrl}/anime/id/${encodeURIComponent(ep.animeId)}`, {
            next: { revalidate: 3600 },
            signal: AbortSignal.timeout(2500),
          });
          if (animeRes.ok) {
            const anime = await animeRes.json();
            animeTitle = anime?.title || "";
            if (!poster && anime?.poster) poster = anime.poster;
          }
        } catch {
          // Ignore anime fetch failure
        }
      }

      const displayTitle = animeTitle
        ? `${animeTitle} Episode ${ep.episodeNumber}`
        : ep?.title || `Episode ${ep?.episodeNumber || ""}`;

      const title = `Watch ${displayTitle} Online Free | Anime Iconic`;
      const description = `Stream ${displayTitle} in HD with English subtitles and multiple fast video servers.`;

      return {
        title,
        description,
        keywords: [
          displayTitle,
          `${displayTitle} english sub`,
          `watch ${displayTitle} online`,
          "3D donghua",
          "watch donghua online free",
        ],
        openGraph: {
          title,
          description,
          type: "video.episode",
          images: poster ? [{ url: poster, alt: displayTitle }] : [],
        },
        twitter: {
          card: "summary_large_image",
          title,
          description,
          images: poster ? [poster] : [],
        },
      };
    }
  } catch {
    // Fallback to default metadata
  }

  return {
    title: "Watch Donghua Episode Online Free | Anime Iconic",
    description: "Stream 3D Donghua episodes online free in HD with English subtitles.",
  };
}

export default function WatchIdLayout({ children }: Props) {
  return <>{children}</>;
}
