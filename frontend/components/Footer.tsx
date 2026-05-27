import Link from "next/link";
import { Play, Heart } from "lucide-react";

const FOOTER_LINKS = [
  { label: "About Us", href: "/about" },
  { label: "Contact Us", href: "/contact" },
  { label: "Privacy Policy", href: "/privacy-policy" },
  { label: "Disclaimer", href: "/disclaimer" },
  { label: "DMCA", href: "/dmca" },
];

export default function Footer() {
  return (
    <footer className="bg-[#080808] border-t border-white/5 mt-auto">
      <div className="max-w-[1600px] mx-auto px-4 md:px-8 py-10 flex flex-col items-center gap-6">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2">
          <div className="bg-red-600 p-1.5 rounded-md shadow-lg shadow-red-600/30">
            <Play className="fill-white text-white" size={16} />
          </div>
          <span className="text-lg font-black tracking-tighter text-white">ANIME <span className="text-red-500">ICONIC</span></span>
        </Link>

        {/* Nav Links */}
        <nav className="flex flex-wrap items-center justify-center gap-2 md:gap-1">
          {FOOTER_LINKS.map((link, i) => (
            <span key={link.href} className="flex items-center">
              <Link
                href={link.href}
                className="text-gray-400 hover:text-white transition-colors text-sm px-3 py-1 hover:underline underline-offset-4"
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
            © {new Date().getFullYear()} <span className="text-gray-400 font-semibold">Anime Iconic</span>. All rights reserved.
          </p>
          <p className="text-gray-600 text-xs flex items-center gap-1">
            Made with <Heart size={12} className="text-red-500 fill-red-500" /> for Donghua fans worldwide
          </p>
        </div>
      </div>
    </footer>
  );
}
