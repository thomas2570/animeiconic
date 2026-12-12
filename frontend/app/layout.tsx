import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ImageFallback from "@/components/ImageFallback";
import { ModalProvider } from "@/context/ModalContext";
import { getSiteUrl } from "@/lib/serverApi";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: "Anime Iconic - Watch 3D Donghua Online Free in HD",
  description: "Watch 3D donghua anime online free in HD with English subtitles, daily episode updates, rankings, and weekly release schedules.",
  keywords: [
    "watch donghua online free",
    "3D donghua",
    "chinese anime",
    "donghua english sub",
    "anime iconic",
    "animekun",
  ],
  openGraph: {
    title: "Anime Iconic - Watch 3D Donghua Online Free in HD",
    description: "Watch 3D donghua anime online free in HD with English subtitles, daily episode updates, and weekly release schedules.",
    type: "website",
    siteName: "Anime Iconic",
  },
  twitter: {
    card: "summary_large_image",
    title: "Anime Iconic - Watch 3D Donghua Online Free in HD",
    description: "Watch 3D donghua anime online free in HD with English subtitles and daily release updates.",
  },
  referrer: "origin-when-cross-origin",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.className} bg-black min-h-screen text-white antialiased flex flex-col`}>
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
