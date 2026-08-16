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
      <div className="max-w-[1600px] mx-auto px-4 md:px-8 py-10 flex flex-col items-center gap-8">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2">
          <div className="bg-[#00cc4c] p-1.5 rounded-md shadow-lg shadow-[#00cc4c]/30">
            <Play className="fill-black text-black" size={16} />
          </div>
          <span className="text-lg font-black tracking-tighter text-white">DONGHUA <span className="text-[#ffd175]">FUN</span></span>
        </Link>

        {/* Browse Links */}
        <nav className="flex flex-wrap items-center justify-center gap-2">
          {BROWSE_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-gray-400 hover:text-[#00cc4c] transition-colors text-sm px-3 py-1 hover:underline underline-offset-4"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Info Links */}
        <nav className="flex flex-wrap items-center justify-center gap-2 md:gap-1">
          {FOOTER_LINKS.map((link, i) => (
            <span key={link.href} className="flex items-center">
              <Link
                href={link.href}
                className="text-gray-500 hover:text-white transition-colors text-xs px-3 py-1 hover:underline underline-offset-4"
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
        <div className="w-full border-t border-white/5 pt-6 flex flex-col md:flex-row items-center justify-between gap-3">
          <p className="text-gray-600 text-xs text-center">
            © {new Date().getFullYear()} <span className="text-gray-400 font-semibold">Donghua Fun</span>. All rights reserved.
          </p>
          <p className="text-gray-600 text-xs flex items-center gap-1 text-center">
            All videos and pictures are collected from the Internet. No files are stored on this server. Made with{" "}
            <Heart size={12} className="text-[#00cc4c] fill-[#00cc4c]" /> for Donghua fans worldwide
          </p>
        </div>
      </div>
    </footer>
  );
}
