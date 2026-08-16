"use client";
import Link from "next/link";
import Image from "next/image";
import { useState, useEffect } from "react";
import { Search, Menu, X, Play, Bookmark, Clock, User, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import api from "@/lib/api";

const NAV_LINKS = [
  { label: "🏠 Home", href: "/" },
  { label: "Donghua", href: "/donghua" },
  { label: "Genres", href: "/genres" },
  { label: "AZ List", href: "/az-list" },
  { label: "Rankings", href: "/trending" },
  { label: "Schedule", href: "/schedule" },
  { label: "💸 Donation 💸", href: "/donate", highlight: true },
];

const TOP_LINKS = [
  { label: "Bookmarks", href: "/bookmarks", icon: <Bookmark size={14} /> },
  { label: "History", href: "/history", icon: <Clock size={14} /> },
  { label: "About Us", href: "/about" },
  { label: "Contact Us", href: "/contact" },
  { label: "Privacy Policy", href: "/privacy-policy" },
  { label: "Disclaimer", href: "/disclaimer" },
  { label: "DMCA", href: "/dmca" },
];

export default function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 0);
    window.addEventListener("scroll", handleScroll);
    const storedUser = localStorage.getItem('user');
    if (storedUser) setUser(JSON.parse(storedUser));
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Search Logic
  useEffect(() => {
    if (searchTerm.length < 2) {
      setResults([]);
      return;
    }

    const delayDebounceFn = setTimeout(async () => {
      setSearching(true);
      try {
        const { data } = await api.get(`/anime?search=${searchTerm}&limit=10`);
        setResults(data.animeList || []);
      } catch (err) {
        console.error("Search error:", err);
      } finally {
        setSearching(false);
      }
    }, 400);

    return () => clearTimeout(delayDebounceFn);
  }, [searchTerm]);

  return (
    <nav className={cn(
      "fixed top-0 w-full z-50 transition-all duration-300",
      isScrolled ? "bg-[#111319]/95 backdrop-blur-md shadow-xl shadow-black/50" : "bg-[#111319]"
    )}>
      {/* Main Top Bar */}
      <div className="border-b border-white/5 px-4 md:px-8 py-3">
        <div className="max-w-[1600px] mx-auto flex items-center justify-between gap-4">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 flex-shrink-0">
            <div className="bg-[#00cc4c] p-1.5 rounded-md shadow-lg shadow-[#00cc4c]/30">
              <Play className="fill-black text-black" size={18} />
            </div>
            <span className="text-xl font-black tracking-tighter text-white">DONGHUA <span className="text-[#ffd175]">FUN</span></span>
          </Link>

          {/* Search */}
          <div className="relative flex-1 max-w-lg hidden md:block">
            <Search className={cn("absolute left-3 top-1/2 -translate-y-1/2 transition-colors", searching ? "text-[#00cc4c] animate-pulse" : "text-gray-500")} size={16} />
            <input
              type="text"
              placeholder="Search donghua (e.g. A Mortal's Journey)..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onFocus={() => setIsSearchFocused(true)}
              className="bg-white/5 border border-white/10 rounded-full py-2 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#00cc4c]/50 w-full text-white placeholder:text-gray-500 transition-all"
            />

            {/* Results Dropdown */}
            {isSearchFocused && searchTerm.length >= 2 && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-[#1d1e20] border border-white/10 rounded-2xl shadow-2xl overflow-hidden z-[60] glass-dark">
                {searching ? (
                  <div className="p-4 text-center text-gray-500 text-xs animate-pulse font-bold uppercase tracking-widest">Searching...</div>
                ) : results.length > 0 ? (
                  <div className="max-h-[400px] overflow-y-auto">
                    {results.map((anime: any) => (
                      <Link
                        key={anime._id}
                        href={`/anime/${anime.slug}`}
                        onClick={() => {
                          setSearchTerm("");
                          setIsSearchFocused(false);
                        }}
                        className="flex items-center gap-4 p-3 hover:bg-white/5 transition-colors border-b border-white/5 last:border-0 group"
                      >
                        <div className="w-12 h-16 relative flex-shrink-0 rounded-lg overflow-hidden border border-white/10">
                          <Image src={anime.poster} alt={anime.title} fill className="object-cover group-hover:scale-110 transition-transform" unoptimized />
                        </div>
                        <div className="flex flex-col gap-0.5">
                          <span className="text-sm font-bold text-white group-hover:text-[#00cc4c] transition-colors line-clamp-1">{anime.title}</span>
                          <div className="flex items-center gap-2 text-[10px] text-gray-500 font-bold uppercase">
                            <span className="text-[#00cc4c]">{anime.status}</span>
                            <span>•</span>
                            <span>{anime.releaseYear}</span>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 text-center text-gray-500 text-xs font-bold uppercase tracking-widest">No results found</div>
                )}
              </div>
            )}
            {/* Overlay to close search */}
            {isSearchFocused && (
              <div className="fixed inset-0 z-[-1]" onClick={() => setIsSearchFocused(false)} />
            )}
          </div>

          {/* Right: Info Links */}
          <div className="hidden lg:flex items-center gap-1 flex-shrink-0">
            {TOP_LINKS.map((link, i) => (
              <span key={link.href} className="flex items-center">
                <Link
                  href={link.href}
                  className="text-gray-400 hover:text-white transition-colors text-sm px-2 py-1 whitespace-nowrap font-medium flex items-center gap-1"
                >
                  {link.icon}{link.label}
                </Link>
                {i < TOP_LINKS.length - 1 && (
                  <span className="text-white/20 text-xs">|</span>
                )}
              </span>
            ))}
            <span className="text-white/20 text-xs">|</span>
            {user ? (
              <Link href={user.role === 'admin' ? '/admin' : '/history'} className="flex items-center gap-1.5 text-[#ffd175] hover:text-[#ffde9c] transition-colors text-sm px-2 py-1 font-bold whitespace-nowrap">
                <User size={14} /> {user.username}
              </Link>
            ) : (
              <Link href="/login" className="flex items-center gap-1.5 text-[#00cc4c] hover:text-[#00a63e] transition-colors text-sm px-2 py-1 font-bold whitespace-nowrap">
                <User size={14} /> Login
              </Link>
            )}
          </div>

          {/* Mobile hamburger */}
          <button className="md:hidden text-white" onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}>
            {isMobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {/* Navigation Bar */}
      <div className="hidden md:flex border-b border-white/5 bg-[#1d1e20] px-4 md:px-8">
        <div className="max-w-[1600px] mx-auto w-full flex items-center justify-center gap-8">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "px-4 py-3.5 text-sm font-black transition-all whitespace-nowrap border-b-2 border-transparent hover:border-[#00cc4c] hover:text-white uppercase tracking-tighter",
                link.highlight
                  ? "text-[#ffd175] hover:text-[#ffde9c]"
                  : "text-gray-400 hover:text-white"
              )}
            >
              {link.label}
            </Link>
          ))}
        </div>
      </div>

      {/* Mobile Menu */}
      {isMobileMenuOpen && (
        <div className="md:hidden absolute top-full left-0 w-full bg-[#111319] border-b border-white/10 flex flex-col text-white shadow-2xl z-50">
          {/* Mobile Search */}
          <div className="p-4 border-b border-white/5">
            <div className="relative">
              <Search className={cn("absolute left-3 top-1/2 -translate-y-1/2 transition-colors", searching ? "text-[#00cc4c] animate-pulse" : "text-gray-400")} size={16} />
              <input 
                type="text" 
                placeholder="Search donghua..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="bg-white/5 border border-white/10 rounded-full py-2 pl-9 pr-4 text-sm w-full focus:outline-none focus:ring-2 focus:ring-[#00cc4c]" 
              />
              
              {/* Mobile Results */}
              {searchTerm.length >= 2 && (
                <div className="mt-3 space-y-2 max-h-[300px] overflow-y-auto">
                  {searching ? (
                    <div className="text-center py-2 text-xs text-gray-500 font-bold uppercase animate-pulse">Searching...</div>
                  ) : results.length > 0 ? (
                    results.map((anime: any) => (
                      <Link
                        key={anime._id}
                        href={`/anime/${anime.slug}`}
                        onClick={() => {
                          setSearchTerm("");
                          setIsMobileMenuOpen(false);
                        }}
                        className="flex items-center gap-3 p-2 hover:bg-white/5 rounded-xl transition-colors"
                      >
                        <div className="w-10 h-14 relative flex-shrink-0 rounded-lg overflow-hidden border border-white/10">
                          <Image src={anime.poster} alt={anime.title} fill className="object-cover" unoptimized />
                        </div>
                        <div className="flex flex-col">
                          <span className="text-xs font-bold text-white line-clamp-1">{anime.title}</span>
                          <span className="text-[10px] text-[#00cc4c] font-bold">{anime.status} • {anime.releaseYear}</span>
                        </div>
                      </Link>
                    ))
                  ) : (
                    <div className="text-center py-2 text-xs text-gray-500 font-bold uppercase">No results found</div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Mobile Nav Links */}
          <div className="flex flex-col divide-y divide-white/5">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setIsMobileMenuOpen(false)}
                className={cn(
                  "px-6 py-3.5 text-sm font-medium hover:bg-white/5 transition-colors",
                  link.highlight ? "text-[#ffd175] font-bold" : "text-gray-300"
                )}
              >
                {link.label}
              </Link>
            ))}
          </div>

          {/* Mobile Legal/Info Links */}
          <div className="border-t border-white/5 p-4 flex flex-wrap gap-x-4 gap-y-2">
            {TOP_LINKS.map((link) => (
              <Link key={link.href} href={link.href} onClick={() => setIsMobileMenuOpen(false)}
                className="text-gray-500 hover:text-gray-300 text-xs transition-colors">
                {link.label}
              </Link>
            ))}
            {user ? (
              <Link href={user.role === 'admin' ? '/admin' : '/history'} onClick={() => setIsMobileMenuOpen(false)}
                className="text-[#ffd175] hover:text-[#ffde9c] text-xs font-bold">
                👤 {user.username} {user.role === 'admin' && '· Admin'}
              </Link>
            ) : (
              <Link href="/login" onClick={() => setIsMobileMenuOpen(false)}
                className="text-[#00cc4c] hover:text-[#00a63e] text-xs font-bold">
                Login / Register
              </Link>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
