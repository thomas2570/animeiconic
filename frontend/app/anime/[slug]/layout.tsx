import type { Metadata } from "next";
import { getBackendApiUrl } from "@/lib/serverApi";

type Props = {
  params: Promise<{ slug: string }>;
  children: React.ReactNode;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;

  try {
    const apiUrl = getBackendApiUrl();
    const res = await fetch(`${apiUrl}/anime/${encodeURIComponent(slug)}`, {
      next: { revalidate: 1800 },
      signal: AbortSignal.timeout(3000),
    });

    if (res.ok) {
      const anime = await res.json();
      if (anime?.title) {
        const title = `Watch ${anime.title} Online Free (All Episodes) | Anime Iconic`;
        const description =
          anime.description?.slice(0, 155) ||
          `Watch ${anime.title} 3D Donghua online free in HD with English subtitles and fast multi-server streaming.`;

        return {
          title,
          description,
          keywords: [
            anime.title,
            `${anime.title} donghua`,
            `watch ${anime.title} online`,
            `${anime.title} english sub`,
            "3D donghua",
            "watch donghua online free",
          ],
          openGraph: {
            title,
            description,
            type: "video.tv_show",
            images: anime.poster ? [{ url: anime.poster, alt: anime.title }] : [],
          },
          twitter: {
            card: "summary_large_image",
            title,
            description,
            images: anime.poster ? [anime.poster] : [],
          },
        };
      }
    }
  } catch {
    // Fallback to default metadata
  }

  return {
    title: "Watch Donghua Online Free | Anime Iconic",
    description: "Watch 3D Donghua online free in HD with English subtitles.",
  };
}

export default function AnimeSlugLayout({ children }: Props) {
  return <>{children}</>;
}
