import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Anime Iconic - Stream Chinese Donghua Free",
  description: "The ultimate platform for 3D Chinese Donghua streaming with automation and real-time updates.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.className} bg-black min-h-screen text-white antialiased flex flex-col`}>
        <Navbar />
        <main className="pt-20 flex-1">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
