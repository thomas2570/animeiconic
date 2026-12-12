import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ImageFallback from "@/components/ImageFallback";
import { ModalProvider } from "@/context/ModalContext";
import { getSiteUrl } from "@/lib/serverApi";

const inter = Inter({ subsets: ["latin"] });

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Anime Iconic - Watch Chinese Anime & 3D Donghua Online Free in HD",
  description: "Watch Chinese anime and 3D Chinese donghua online free in HD with English subtitles. Daily new donghua episode updates, rankings, and weekly release schedules on Anime Iconic.",
  keywords: [
    "Chinese anime",
    "Chinese donghua",
    "donghua",
    "3D donghua",
    "watch Chinese anime online free",
    "watch donghua online free",
    "donghua english sub",
    "Anime Iconic",
    "animeiconic",
    "animekun",
  ],
  openGraph: {
    title: "Anime Iconic - Watch Chinese Anime & 3D Donghua Online Free in HD",
    description: "Watch Chinese anime and 3D Chinese donghua online free in HD with English subtitles, daily episode updates, and weekly release schedules.",
    type: "website",
    siteName: "Anime Iconic",
    url: siteUrl,
  },
  twitter: {
    card: "summary_large_image",
    title: "Anime Iconic - Watch Chinese Anime & 3D Donghua Online Free in HD",
    description: "Watch Chinese anime and 3D Chinese donghua online free in HD with English subtitles and daily release updates.",
  },
  referrer: "origin-when-cross-origin",
};

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Anime Iconic",
  alternateName: ["Anime Iconic Donghua", "AnimeKun"],
  url: siteUrl,
  description: "Watch Chinese anime and 3D Chinese donghua online free in HD with English subtitles.",
  potentialAction: {
    "@type": "SearchAction",
    target: `${siteUrl}/donghua?search={search_term_string}`,
    "query-input": "required name=search_term_string",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.className} bg-black min-h-screen text-white antialiased flex flex-col`}>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
        />
        <ModalProvider>
          <Navbar />
          <ImageFallback />
          <main className="pt-20 flex-1 pb-16 md:pb-0">
            {children}
          </main>
          <Footer />
        </ModalProvider>
      </body>
    </html>
  );
}
