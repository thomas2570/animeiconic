"use client";
import Link from "next/link";
import Image from "next/image";
import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Search,
  Menu,
  X,
  Play,
  Bookmark,
  Clock,
  User,
  CalendarDays,
  Home as HomeIcon,
  Compass,
  Sparkles,
  Heart,
  ChevronRight,
  ChevronDown,
  Shield,
  LayoutDashboard,
  LogOut,
} from "lucide-react";
import { cn } from "@/lib/utils";
import api from "@/lib/api";

const NAV_LINKS = [
  { label: "Home", href: "/", icon: HomeIcon },
  { label: "Schedule", href: "/schedule", icon: CalendarDays },
  { label: "AZ List", href: "/az-list", icon: Compass },
  { label: "Bookmarks", href: "/bookmarks", icon: Bookmark },
  { label: "Genres", href: "/genres", icon: Sparkles },
  { label: "History", href: "/history", icon: Clock },
  { label: "Donation", href: "/donate", icon: Heart, highlight: true },
];

const TOP_LINKS = [
  { label: "About Us", href: "/about" },
  { label: "Contact Us", href: "/contact" },
  { label: "Privacy Policy", href: "/privacy-policy" },
  { label: "Disclaimer", href: "/disclaimer" },
  { label: "DMCA", href: "/dmca" },
];

const MOBILE_BOTTOM_NAV = [
  { label: "Home", href: "/", icon: HomeIcon },
  { label: "Schedule", href: "/schedule", icon: CalendarDays },
  { label: "Browse", href: "/az-list", icon: Compass },
  { label: "Saved", href: "/bookmarks", icon: Bookmark },
  { label: "History", href: "/history", icon: Clock },
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 0);
    window.addEventListener("scroll", handleScroll);
    try {
      const storedUser = localStorage.getItem("user");
      if (storedUser) setUser(JSON.parse(storedUser));
    } catch {}
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close user dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest("#user-menu-dropdown")) {
        setIsUserMenuOpen(false);
      }
    };
    if (isUserMenuOpen) {
      document.addEventListener("click", handleClickOutside);
    }
    return () => document.removeEventListener("click", handleClickOutside);
  }, [isUserMenuOpen]);

  // Lock background scrolling when full-screen mobile menu is open
  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isMobileMenuOpen]);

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
    }, 350);

    return () => clearTimeout(delayDebounceFn);
  }, [searchTerm]);

  const handleLogout = () => {
    try {
      localStorage.removeItem("user");
      localStorage.removeItem("token");
    } catch {}
    setUser(null);
    setIsUserMenuOpen(false);
    setIsMobileMenuOpen(false);
    if (pathname.startsWith("/admin")) {
      router.push("/");
    }
  };

  const displayName = user ? (user.name || user.username || user.email?.split("@")[0] || "User") : "";

  return (
    <>
      <nav
        className={cn(
          "fixed top-0 w-full z-50 transition-all duration-300",
          isScrolled ? "bg-[#111319]/95 backdrop-blur-md shadow-xl shadow-black/50" : "bg-[#111319]"
        )}
      >
        {/* Main Top Bar */}
        <div className="border-b border-white/5 px-3 sm:px-6 md:px-8 py-2.5 sm:py-3">
          <div className="max-w-[1600px] mx-auto flex items-center justify-between gap-3 sm:gap-4">
            {/* Logo */}
            <Link
              href="/"
              onClick={() => setIsMobileMenuOpen(false)}
              className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0"
            >
              <div className="bg-red-600 p-1 sm:p-1.5 rounded-md shadow-lg shadow-red-600/30">
                <Play className="fill-white text-white" size={15} />
              </div>
              <span className="text-base sm:text-lg font-black tracking-tight text-white">
                ANIME <span className="text-red-500">ICONIC</span>
              </span>
            </Link>

            {/* Desktop Search Bar */}
            <div className="relative flex-1 max-w-xl hidden md:block">
              <Search
                className={cn(
                  "absolute left-3 top-1/2 -translate-y-1/2 transition-colors",
                  searching ? "text-[#00cc4c] animate-pulse" : "text-gray-500"
                )}
                size={15}
              />
              <input
                type="text"
                placeholder="Search donghua (e.g. Renegade Immortal)..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onFocus={() => setIsSearchFocused(true)}
                className="bg-white/5 border border-white/10 rounded-full py-1.5 pl-9 pr-4 text-xs focus:outline-none focus:ring-2 focus:ring-[#00cc4c]/50 w-full text-white placeholder:text-gray-500 transition-all"
              />

              {/* Results Dropdown */}
              {isSearchFocused && searchTerm.length >= 2 && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-[#1d1e20] border border-white/10 rounded-2xl shadow-2xl overflow-hidden z-[60] glass-dark">
                  {searching ? (
                    <div className="p-3 text-center text-gray-400 text-xs animate-pulse font-bold uppercase tracking-wider">
                      Searching...
                    </div>
                  ) : results.length > 0 ? (
                    <div className="max-h-[350px] overflow-y-auto episodes-scroll">
                      {results.map((anime: any) => (
                        <Link
                          key={anime._id}
                          href={`/anime/${anime.slug}`}
                          onClick={() => {
                            setSearchTerm("");
                            setIsSearchFocused(false);
                          }}
                          className="flex items-center gap-3 p-2.5 hover:bg-white/5 transition-colors border-b border-white/5 last:border-0 group"
                        >
                          <div className="w-10 h-14 relative flex-shrink-0 rounded-lg overflow-hidden border border-white/10 bg-black">
                            <Image
                              src={anime.poster}
                              alt={anime.title}
                              fill
                              className="object-cover group-hover:scale-108 transition-transform"
                              unoptimized
                            />
                          </div>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-xs font-bold text-white group-hover:text-[#00cc4c] transition-colors line-clamp-1">
                              {anime.title}
                            </span>
                            <div className="flex items-center gap-2 text-[9px] text-gray-500 font-bold uppercase">
                              <span className="text-[#00cc4c]">{anime.status}</span>
                              <span>•</span>
                              <span>{anime.releaseYear}</span>
                            </div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <div className="p-3 text-center text-gray-400 text-xs font-bold uppercase tracking-wider">
                      No results found
                    </div>
                  )}
                </div>
              )}
              {/* Overlay to close search */}
              {isSearchFocused && (
                <div className="fixed inset-0 z-[-1]" onClick={() => setIsSearchFocused(false)} />
              )}
            </div>

            {/* Right: Info Links & User Menu (Desktop / Tablet) */}
            <div className="hidden md:flex items-center gap-2 flex-shrink-0">
              <div className="hidden lg:flex items-center gap-2">
                {TOP_LINKS.map((link, i) => (
                  <span key={link.href} className="flex items-center">
                    <Link
                      href={link.href}
                      className="text-gray-400 hover:text-white transition-colors text-xs px-1.5 py-1 whitespace-nowrap font-medium"
                    >
                      {link.label}
                    </Link>
                    {i < TOP_LINKS.length - 1 && <span className="text-white/20 text-xs ml-1.5">|</span>}
                  </span>
                ))}
                <span className="text-white/20 text-xs mx-1">|</span>
              </div>

              {user ? (
                <div className="relative" id="user-menu-dropdown">
                  <button
                    onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                    className="flex items-center gap-2 py-1.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white transition-all cursor-pointer select-none"
                    aria-label="User menu"
                  >
                    <div
                      className={cn(
                        "w-6 h-6 rounded-full flex items-center justify-center text-xs font-black shadow-sm",
                        user.role === "admin"
                          ? "bg-gradient-to-br from-amber-400 to-[#ffd175] text-black"
                          : "bg-gradient-to-br from-[#00cc4c] to-emerald-400 text-black"
                      )}
                    >
                      {displayName[0]?.toUpperCase() || "U"}
                    </div>
                    <span className="text-xs font-bold max-w-[130px] truncate text-gray-200">
                      {displayName}
                    </span>
                    <ChevronDown
                      size={13}
                      className={cn("text-gray-400 transition-transform duration-200", isUserMenuOpen && "rotate-180")}
                    />
                  </button>

                  {/* Dropdown Menu */}
                  {isUserMenuOpen && (
                    <div className="absolute right-0 top-full mt-2 w-60 bg-[#14161f] border border-white/10 rounded-2xl shadow-2xl overflow-hidden z-[70] backdrop-blur-2xl animate-in fade-in zoom-in-95 duration-150">
                      {/* User Info Header */}
                      <div className="p-3.5 border-b border-white/5 bg-white/[0.02]">
                        <p className="text-xs font-bold text-white truncate">{displayName}</p>
                        <p className="text-[11px] text-gray-400 truncate mt-0.5">{user.email}</p>
                        <div className="mt-2">
                          {user.role === "admin" ? (
                            <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#ffd175]/15 text-[#ffd175] border border-[#ffd175]/30">
                              <Shield size={10} /> Administrator
                            </span>
                          ) : (
                            <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/10 text-gray-300">
                              Member
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Menu Links */}
                      <div className="p-1.5 flex flex-col gap-0.5">
                        {user.role === "admin" && (
                          <Link
                            href="/admin"
                            onClick={() => setIsUserMenuOpen(false)}
                            className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-[#ffd175] hover:bg-[#ffd175]/10 transition-colors"
                          >
                            <LayoutDashboard size={14} />
                            <span>Control Panel</span>
                          </Link>
                        )}
                        <Link
                          href="/history"
                          onClick={() => setIsUserMenuOpen(false)}
                          className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-gray-300 hover:text-white hover:bg-white/5 transition-colors"
                        >
                          <Clock size={14} className="text-gray-400" />
                          <span>Watch History</span>
                        </Link>
                        <Link
                          href="/bookmarks"
                          onClick={() => setIsUserMenuOpen(false)}
                          className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-gray-300 hover:text-white hover:bg-white/5 transition-colors"
                        >
                          <Bookmark size={14} className="text-gray-400" />
                          <span>Saved Bookmarks</span>
                        </Link>

                        <div className="border-t border-white/5 my-1" />

                        <button
                          onClick={handleLogout}
                          className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-colors cursor-pointer text-left"
                        >
                          <LogOut size={14} />
                          <span>Log Out</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <Link
                  href="/login"
                  className="flex items-center gap-1.5 text-[#00cc4c] hover:text-[#00e655] transition-colors text-xs px-3 py-1.5 font-bold whitespace-nowrap bg-white/5 hover:bg-white/10 rounded-xl border border-white/10 shadow-sm"
                >
                  <User size={13} /> Login
                </Link>
              )}
            </div>

            {/* Mobile Header Actions */}
            <div className="flex md:hidden items-center gap-2">
              {/* Mobile Search Toggle */}
              <button
                aria-label="Open search"
                onClick={() => {
                  setIsMobileSearchOpen(!isMobileSearchOpen);
                  if (isMobileMenuOpen) setIsMobileMenuOpen(false);
                }}
                className="p-1.5 rounded-lg text-gray-300 hover:text-white hover:bg-white/5 transition-colors"
              >
                <Search size={18} />
              </button>

              {/* Mobile Hamburger / 3-dot Menu Toggle */}
              <button
                aria-label="Toggle menu"
                className={cn(
                  "p-1.5 rounded-lg transition-colors cursor-pointer",
                  isMobileMenuOpen ? "text-[#00cc4c] bg-white/5" : "text-gray-300 hover:text-white"
                )}
                onClick={() => {
                  setIsMobileMenuOpen(!isMobileMenuOpen);
                  if (isMobileSearchOpen) setIsMobileSearchOpen(false);
                }}
              >
                {isMobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
              </button>
            </div>
          </div>

          {/* Mobile Search Bar Expansion */}
          {isMobileSearchOpen && (
            <div className="mt-2.5 md:hidden">
              <div className="relative">
                <Search
                  className={cn(
                    "absolute left-3 top-1/2 -translate-y-1/2 transition-colors",
                    searching ? "text-[#00cc4c] animate-pulse" : "text-gray-400"
                  )}
                  size={14}
                />
                <input
                  type="text"
                  placeholder="Search donghua..."
                  value={searchTerm}
                  autoFocus
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="bg-white/10 border border-white/15 rounded-full py-1.5 pl-8 pr-8 text-xs w-full focus:outline-none focus:ring-1 focus:ring-[#00cc4c] text-white placeholder-gray-400"
                />
                {searchTerm && (
                  <button
                    onClick={() => setSearchTerm("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white text-xs font-bold"
                  >
                    ✕
                  </button>
                )}
              </div>

              {/* Mobile Search Results */}
              {searchTerm.length >= 2 && (
                <div className="mt-2 bg-[#1a1b22] border border-white/10 rounded-xl max-h-[300px] overflow-y-auto p-1 shadow-2xl">
                  {searching ? (
                    <div className="text-center py-3 text-xs text-gray-400 font-bold uppercase animate-pulse">
                      Searching...
                    </div>
                  ) : results.length > 0 ? (
                    results.map((anime: any) => (
                      <Link
                        key={anime._id}
                        href={`/anime/${anime.slug}`}
                        onClick={() => {
                          setSearchTerm("");
                          setIsMobileSearchOpen(false);
                        }}
                        className="flex items-center gap-2.5 p-2 hover:bg-white/5 rounded-lg transition-colors border-b border-white/5 last:border-0"
                      >
                        <div className="w-9 h-12 relative flex-shrink-0 rounded overflow-hidden bg-black">
                          <Image src={anime.poster} alt={anime.title} fill className="object-cover" unoptimized />
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="text-xs font-bold text-white truncate">{anime.title}</span>
                          <span className="text-[10px] text-[#00cc4c] font-semibold">
                            {anime.status} • {anime.releaseYear}
                          </span>
                        </div>
                      </Link>
                    ))
                  ) : (
                    <div className="text-center py-3 text-xs text-gray-400 font-bold uppercase">
                      No results found
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Desktop Navigation Links Bar */}
        <div className="hidden md:flex border-b border-white/5 bg-[#171920] px-3 sm:px-6 md:px-8">
          <div className="max-w-[1600px] mx-auto w-full flex items-center">
            {/* Shifted so HOME starts exactly where SCHEDULE was positioned */}
            <div
              style={{ paddingLeft: 300 }}
              className="flex items-center gap-2 sm:gap-4 lg:gap-6"
            >
              {NAV_LINKS.map((link) => {
                const isActive = pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={cn(
                      "px-1.5 py-2.5 text-xs font-black transition-all whitespace-nowrap border-b-2 uppercase tracking-tight",
                      isActive
                        ? "border-[#00cc4c] text-white"
                        : link.highlight
                          ? "border-transparent text-[#ffd175] hover:text-[#ffde9c] hover:border-[#ffd175]"
                          : "border-transparent text-gray-400 hover:border-[#00cc4c] hover:text-white"
                    )}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>

        {/* ── Full-Screen Mobile Drawer: Completely covers page (No background showing) ── */}
        {isMobileMenuOpen && (
          <div className="md:hidden fixed inset-0 top-[52px] sm:top-[56px] z-50 bg-[#111319] flex flex-col justify-between overflow-y-auto px-4 py-5 animate-in fade-in duration-200">
            <div className="flex flex-col gap-4">
              {/* Login / Register Prominent Button / User Card */}
              {user ? (
                <div className="bg-[#181a22] border border-white/10 rounded-2xl p-4 flex items-center justify-between shadow-lg">
                  <div className="flex items-center gap-3">
                    <div
                      className={cn(
                        "w-10 h-10 rounded-full flex items-center justify-center font-black text-sm",
                        user.role === "admin"
                          ? "bg-[#ffd175] text-black"
                          : "bg-[#00cc4c] text-black"
                      )}
                    >
                      {displayName[0]?.toUpperCase() || "U"}
                    </div>
                    <div className="flex flex-col">
                      <span className="font-bold text-sm text-white">{displayName}</span>
                      <span className="text-[10px] text-[#ffd175] font-semibold uppercase tracking-wider">
                        {user.role === "admin" ? "Administrator" : "Member"}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {user.role === "admin" && (
                      <Link
                        href="/admin"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="text-xs font-bold text-black bg-[#ffd175] hover:bg-[#ffde9c] px-2.5 py-1.5 rounded-lg flex items-center gap-1"
                      >
                        <LayoutDashboard size={13} /> Panel
                      </Link>
                    )}
                    <button
                      onClick={handleLogout}
                      className="p-2 text-gray-400 hover:text-red-400 rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
                      title="Logout"
                    >
                      <LogOut size={16} />
                    </button>
                  </div>
                </div>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#00cc4c] hover:bg-[#00b040] text-black font-black text-sm uppercase tracking-wider shadow-lg shadow-[#00cc4c]/25 transition-all active:scale-[0.98] cursor-pointer"
                >
                  <User size={18} className="fill-black" />
                  <span>Login / Register</span>
                </Link>
              )}

              {/* Navigation Links with Icons and Arrows */}
              <div className="flex flex-col gap-1 bg-[#16181f] border border-white/5 rounded-2xl p-2 shadow-lg">
                {NAV_LINKS.map((link) => {
                  const Icon = link.icon;
                  const isActive = pathname === link.href;

                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={cn(
                        "flex items-center justify-between px-3.5 py-3 rounded-xl transition-all cursor-pointer",
                        isActive
                          ? "bg-[#00cc4c]/15 text-[#00cc4c] font-black"
                          : link.highlight
                            ? "text-[#ffd175] hover:bg-white/5 font-bold"
                            : "text-gray-200 hover:bg-white/5 hover:text-white font-semibold"
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={cn(
                            "w-8 h-8 rounded-lg flex items-center justify-center",
                            isActive
                              ? "bg-[#00cc4c] text-black"
                              : link.highlight
                                ? "bg-[#ffd175]/15 text-[#ffd175]"
                                : "bg-white/5 text-gray-300"
                          )}
                        >
                          <Icon size={16} />
                        </div>
                        <span className="text-sm">{link.label}</span>
                      </div>
                      <ChevronRight
                        size={15}
                        className={cn(
                          "transition-transform",
                          isActive ? "text-[#00cc4c]" : "text-gray-600"
                        )}
                      />
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Clean bottom brand badge (About, Contact, DMCA, Disclaimer are completely hidden as requested!) */}
            <div className="pt-6 pb-2 text-center text-[11px] text-gray-500 font-medium">
              Anime Iconic • 3D Donghua Streaming
            </div>
          </div>
        )}
      </nav>

      {/* ── Native-Style Mobile Bottom Navigation Bar (hidden when full menu is open) ─ */}
      {!isMobileMenuOpen && (
        <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#111319]/95 backdrop-blur-lg border-t border-white/10 px-2 py-1.5 flex items-center justify-around shadow-2xl shadow-black">
          {MOBILE_BOTTOM_NAV.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 px-3 py-1 rounded-xl transition-all",
                  isActive
                    ? "text-[#00cc4c] font-black scale-105"
                    : "text-gray-400 hover:text-white font-medium"
                )}
              >
                <Icon size={18} className={isActive ? "text-[#00cc4c]" : "text-gray-400"} />
                <span className="text-[10px] tracking-tight">{item.label}</span>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
