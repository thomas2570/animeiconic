import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ImageFallback from "@/components/ImageFallback";
import { ModalProvider } from "@/context/ModalContext";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Anime Iconic - Watch Donghua Online Free",
  description: "Watch donghua anime online free with English episode guides, rankings, and release updates. No files stored on this server — all videos embedded from the internet.",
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
