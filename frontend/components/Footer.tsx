import Link from "next/link";
import { Play, Heart } from "lucide-react";

const FOOTER_LINKS = [
  { label: "About Us", href: "/about" },
  { label: "Contact Us", href: "/contact" },
  { label: "Privacy Policy", href: "/privacy-policy" },
  { label: "Disclaimer", href: "/disclaimer" },
  { label: "DMCA", href: "/dmca" },
];

const BROWSE_LINKS = [
  { label: "All Donghua", href: "/donghua" },
  { label: "AZ List", href: "/az-list" },
  { label: "Genres", href: "/genres" },
  { label: "Rankings", href: "/trending" },
  { label: "Schedule", href: "/schedule" },
  { label: "Bookmarks", href: "/bookmarks" },
  { label: "History", href: "/history" },
  { label: "Donation", href: "/donate" },
];

export default function Footer() {
  return (
    <footer className="bg-[#0d0e11] border-t border-white/5 mt-auto">
      <div className="max-w-[1600px] mx-auto px-3 sm:px-6 md:px-8 pt-6 sm:pt-8 pb-24 sm:pb-8 flex flex-col items-center gap-5 sm:gap-6">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-1.5 sm:gap-2">
          <div className="bg-red-600 p-1 sm:p-1.5 rounded-md shadow-lg shadow-red-600/30">
            <Play className="fill-white text-white" size={14} />
          </div>
          <span className="text-base sm:text-lg font-black tracking-tight text-white">
            ANIME <span className="text-red-500">ICONIC</span>
          </span>
        </Link>

        {/* Browse Links */}
        <nav className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
          {BROWSE_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-gray-400 hover:text-[#00cc4c] transition-colors text-xs px-2.5 py-1 hover:underline underline-offset-4"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Info Links */}
        <nav className="flex flex-wrap items-center justify-center gap-1 sm:gap-2">
          {FOOTER_LINKS.map((link, i) => (
            <span key={link.href} className="flex items-center">
              <Link
                href={link.href}
                className="text-gray-500 hover:text-white transition-colors text-[11px] px-2 py-0.5"
              >
                {link.label}
              </Link>
              {i < FOOTER_LINKS.length - 1 && (
                <span className="text-white/10 hidden md:inline">|</span>
              )}
            </span>
          ))}
        </nav>

        {/* Divider */}
        <div className="w-full border-t border-white/5 pt-4 flex flex-col md:flex-row items-center justify-between gap-2.5">
          <p className="text-gray-500 text-[11px] text-center md:text-left">
            © {new Date().getFullYear()} <span className="text-gray-300 font-semibold">Anime Iconic</span>. All rights reserved.
          </p>
          <p className="text-gray-500 text-[11px] text-center md:text-right leading-relaxed max-w-xl">
            Videos &amp; images collected from the Internet. No files stored on this server. Made with{" "}
            <Heart size={11} className="inline text-red-600 fill-red-600 align-middle -mt-0.5 mx-0.5" /> for Donghua fans
          </p>
        </div>
      </div>
    </footer>
  );
}
