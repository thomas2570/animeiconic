"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Bookmark, Sparkles, Film } from "lucide-react";
import api from "@/lib/api";
import NetflixHero from "@/components/NetflixHero";
import TrendingScroll from "@/components/TrendingScroll";
import DaySchedule from "@/components/DaySchedule";
import Sidebar from "@/components/Sidebar";

export default function Home() {
  const [groupedReleases, setGroupedReleases] = useState<{ dateStr: string; items: any[] }[]>([]);
  const [heroSlides, setHeroSlides] = useState<any[]>([]);
  const [movies, setMovies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [bookmarks, setBookmarks] = useState<string[]>([]);

  const getSectionTitle = (dateStr: string) => {
    const today = new Date();
    const todayStr = today.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
    const yesterdayStr = yesterday.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

    if (dateStr === todayStr) {
      return `Today's Releases (${today.toLocaleDateString('en-US', { weekday: 'long' })})`;
    }
    if (dateStr === yesterdayStr) {
      return `Yesterday's Updates (${yesterday.toLocaleDateString('en-US', { weekday: 'long' })})`;
    }
    try {
      const d = new Date(dateStr);
      const dayName = d.toLocaleDateString('en-US', { weekday: 'long' });
      const dayMonth = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      return `${dayName}'s Releases (${dayMonth})`;
    } catch {
      return dateStr;
    }
  };

  useEffect(() => {
    const fetchLatest = async () => {
      try {
        const { data } = await api.get("/episodes/latest?limit=100");
        const items = data || [];
        
        // Group by local date string
        const groups: Record<string, any[]> = {};
        items.forEach((item: any) => {
          const date = new Date(item.episode.updatedAt || item.episode.createdAt || Date.now());
          const dateStr = date.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
          if (!groups[dateStr]) groups[dateStr] = [];
          groups[dateStr].push(item);
        });

        const sortedGroups: { dateStr: string; items: any[] }[] = [];
        const seen = new Set();
        const now = Date.now();
        items.forEach((item: any) => {
          const date = new Date(item.episode.updatedAt || item.episode.createdAt || Date.now());
          const ageInDays = (now - date.getTime()) / (1000 * 60 * 60 * 24);
          // Only group recently crawled / active days (within 7 days) so old historical syncs don't appear as daily releases
          if (ageInDays > 7) return;

          const dateStr = date.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
          if (!seen.has(dateStr)) {
            seen.add(dateStr);
            sortedGroups.push({ dateStr, items: groups[dateStr] });
          }
        });

        // Safety fallback: if no items in last 7 days, show the latest available group
        if (sortedGroups.length === 0 && items.length > 0) {
          const fallbackDateStr = new Date(items[0].episode.updatedAt || items[0].episode.createdAt || Date.now())
            .toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
          sortedGroups.push({ dateStr: fallbackDateStr, items: groups[fallbackDateStr] || items.slice(0, 16) });
        }

        setGroupedReleases(sortedGroups);
        if (sortedGroups.length > 0 && sortedGroups[0].items.length > 0) {
          setHeroSlides(sortedGroups[0].items.slice(0, 8));
        } else if (items.length > 0) {
          setHeroSlides(items.slice(0, 8));
        }
      } catch (error) {
        console.error("Error fetching latest releases:", error);
      } finally {
        setLoading(false);
      }
    };
    
    const fetchMovies = async () => {
      try {
        const { data } = await api.get("/anime?search=movie&limit=8");
        setMovies(data.animeList || []);
      } catch (err) {
        console.error("Error fetching movies:", err);
      }
    };

    fetchLatest();
    fetchMovies();
    const stored = JSON.parse(localStorage.getItem("bookmarks") || "[]");
    setBookmarks(stored.map((b: any) => b._id));
  }, []);

  const toggleBookmark = (e: React.MouseEvent, anime: any) => {
    e.preventDefault();
    e.stopPropagation();
    const stored: any[] = JSON.parse(localStorage.getItem("bookmarks") || "[]");
    const isBookmarked = stored.some((b) => b._id === anime._id);
    if (isBookmarked) {
      const updated = stored.filter((b) => b._id !== anime._id);
      localStorage.setItem("bookmarks", JSON.stringify(updated));
      setBookmarks((prev) => prev.filter((id) => id !== anime._id));
    } else {
      localStorage.setItem("bookmarks", JSON.stringify([...stored, anime]));
      setBookmarks((prev) => [...prev, anime._id]);
    }
  };

  return (
    <div className="flex flex-col gap-6 sm:gap-10 pb-20">
      {/* ── Netflix Hero Slider ────────────────────────────────────────────── */}
      <NetflixHero slides={heroSlides.length > 0 ? heroSlides : undefined} />

      {/* ── Top Trending Horizontal Scroll ─────────────────────────────────── */}
      <section className="px-3 sm:px-6 md:px-12 max-w-[1600px] mx-auto w-full">
        <TrendingScroll />
      </section>

      {/* ── Weekly Day-Wise Release Schedule ────────────────────────────────── */}
      <section className="px-3 sm:px-6 md:px-12 max-w-[1600px] mx-auto w-full">
        <DaySchedule />
      </section>

      {/* ── Main Layout ──────────────────────────────────────────────────────── */}
      <main className="px-3 sm:px-6 md:px-12 max-w-[1600px] mx-auto w-full flex flex-col lg:flex-row gap-8 lg:gap-10">
        
        {/* Left Column: Latest Releases */}
        <div className="flex-1 flex flex-col gap-8 sm:gap-10">
          {loading ? (
            <div>
              <div className="flex items-center justify-between mb-4 sm:mb-6">
                <h2 className="text-base sm:text-xl md:text-2xl font-black uppercase tracking-tight flex items-center gap-2">
                  <div className="w-1.5 h-6 bg-[#00cc4c] rounded-full" />
                  Latest Releases
                </h2>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-4 md:gap-5">
                {[...Array(8)].map((_, i) => (
                  <div key={i} className="aspect-[2/3] bg-white/5 rounded-xl animate-pulse" />
                ))}
              </div>
            </div>
          ) : (
            groupedReleases.slice(0, 3).map((group, groupIndex) => (
              <div key={group.dateStr}>
                <div className="flex items-center justify-between mb-4 sm:mb-6">
                  <h2 className="text-base sm:text-xl md:text-2xl font-black uppercase tracking-tight flex items-center gap-2">
                    <div className="w-1.5 h-6 bg-[#00cc4c] rounded-full" />
                    {getSectionTitle(group.dateStr)}
                  </h2>
                  {groupIndex === 0 && (
                    <Link href="/az-list" className="text-[#00cc4c] text-[11px] sm:text-xs font-black uppercase hover:underline tracking-wider">
                      View All Series →
                    </Link>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3.5 md:gap-5">
                  {group.items.slice(0, 16).map((item) => {
                    const anime = item.anime;
                    const episode = item.episode;
                    if (!anime) return null;
                    const isBookmarked = bookmarks.includes(anime._id);
                    return (
                      <div key={anime._id} className="group relative flex flex-col gap-1.5">
                        <Link href={`/anime/${anime.slug}`} className="block">
                          <div className="aspect-[2/3] relative rounded-xl overflow-hidden border border-white/10 bg-[#1e2027] shadow-md group-hover:border-[#00cc4c]/50 transition-all duration-300">
                            <Image
                              src={anime.poster || "https://images.unsplash.com/photo-1541562232579-512a21360020?q=80&w=400"}
                              alt={anime.title}
                              fill
                              className="object-cover group-hover:scale-108 transition-transform duration-500"
                              unoptimized
                              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 220px"
                            />
                            
                            {/* Status badge */}
                            <div className={`absolute top-1.5 left-1.5 text-[8px] sm:text-[9px] font-black px-1.5 py-0.2 rounded-full uppercase tracking-tighter z-10 ${
                              anime.status === 'Ongoing' ? 'bg-[#00cc4c] text-black' : 'bg-red-600 text-white'
                            }`}>
                              {anime.status}
                            </div>

                            {/* Episode badge (bottom) */}
                            <div className="absolute bottom-1.5 left-1.5 z-10">
                              <span className="text-[9px] sm:text-[10px] font-black px-1.5 py-0.2 rounded uppercase tracking-wider bg-black/85 text-[#00cc4c] border border-[#00cc4c]/40 backdrop-blur-sm">
                                EP {episode.episodeNumber || '?'}
                              </span>
                            </div>

                            {/* Hover overlay */}
                            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-2.5 gap-1.5 z-20">
                               <div className="bg-[#00cc4c] py-1 rounded-lg font-black text-[9px] sm:text-[10px] text-center text-black uppercase tracking-wider transform translate-y-1 group-hover:translate-y-0 transition-transform">
                                 Watch Now
                                </div>
                            </div>

                            {/* Bookmark button */}
                            <button
                              onClick={(e) => toggleBookmark(e, anime)}
                              aria-label="Bookmark"
                              className={`absolute top-1.5 right-1.5 z-30 w-6 h-6 rounded-md flex items-center justify-center transition-all ${
                                isBookmarked
                                  ? "bg-red-600 text-white"
                                  : "bg-black/60 text-white opacity-0 group-hover:opacity-100 hover:bg-red-600"
                              }`}
                            >
                              <Bookmark size={11} className={isBookmarked ? "fill-white" : ""} />
                            </button>
                          </div>

                          <div className="mt-1.5 space-y-0.5 px-0.5">
                            <h3 className="font-bold text-xs sm:text-sm line-clamp-1 group-hover:text-[#00cc4c] transition-colors tracking-tight">
                              {anime.title}
                            </h3>
                            <div className="text-[10px] text-gray-500 flex items-center gap-1.5 font-semibold">
                              <span>{anime.releaseYear}</span>
                              <span>•</span>
                              <span className="text-[#00cc4c]">EP {episode.episodeNumber || '?'}</span>
                            </div>
                          </div>
                        </Link>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}

          {/* Donghua Movies Section */}
          {!loading && movies.length > 0 && (
            <div className="mt-4 sm:mt-6">
              <div className="flex items-center justify-between mb-4 sm:mb-6">
                <h2 className="text-base sm:text-xl md:text-2xl font-black uppercase tracking-tight flex items-center gap-2">
                  <div className="w-1.5 h-6 bg-[#00cc4c] rounded-full" />
                  Donghua Movies
                </h2>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3.5 md:gap-5">
                {movies.map((anime) => {
                  const isBookmarked = bookmarks.includes(anime._id);
                  return (
                    <div key={anime._id} className="group relative flex flex-col gap-1.5">
                      <Link href={`/anime/${anime.slug}`} className="block">
                        <div className="aspect-[2/3] relative rounded-xl overflow-hidden border border-white/10 bg-[#1e2027] shadow-md group-hover:border-[#00cc4c]/50 transition-all duration-300">
                          <Image
                            src={anime.poster || "https://images.unsplash.com/photo-1541562232579-512a21360020?q=80&w=400"}
                            alt={anime.title}
                            fill
                            className="object-cover group-hover:scale-108 transition-transform duration-500"
                            unoptimized
                            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 220px"
                          />
                          
                          <div className={`absolute top-1.5 left-1.5 text-[8px] sm:text-[9px] font-black px-1.5 py-0.2 rounded-full uppercase tracking-tighter z-10 ${
                            anime.status === 'Ongoing' ? 'bg-[#00cc4c] text-black' : 'bg-red-600 text-white'
                          }`}>
                            {anime.status}
                          </div>

                          <div className="absolute bottom-1.5 left-1.5 z-10">
                            <span className="text-[9px] sm:text-[10px] font-black px-1.5 py-0.2 rounded uppercase tracking-wider bg-black/85 text-amber-400 border border-amber-400/40 backdrop-blur-sm">
                              Movie
                            </span>
                          </div>

                          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-2.5 gap-1.5 z-20">
                             <div className="bg-[#00cc4c] py-1 rounded-lg font-black text-[9px] sm:text-[10px] text-center text-black uppercase tracking-wider transform translate-y-1 group-hover:translate-y-0 transition-transform">
                               Watch Now
                             </div>
                          </div>

                          <button
                            onClick={(e) => toggleBookmark(e, anime)}
                            aria-label="Bookmark"
                            className={`absolute top-1.5 right-1.5 z-30 w-6 h-6 rounded-md flex items-center justify-center transition-all ${
                              isBookmarked
                                ? "bg-red-600 text-white"
                                : "bg-black/60 text-white opacity-0 group-hover:opacity-100 hover:bg-red-600"
                            }`}
                          >
                            <Bookmark size={11} className={isBookmarked ? "fill-white" : ""} />
                          </button>
                        </div>

                        <div className="mt-1.5 space-y-0.5 px-0.5">
                          <h3 className="font-bold text-xs sm:text-sm line-clamp-1 group-hover:text-[#00cc4c] transition-colors tracking-tight">
                            {anime.title}
                          </h3>
                          <div className="text-[10px] text-gray-500 flex items-center gap-1.5 font-semibold">
                            <span>{anime.releaseYear || new Date().getFullYear()}</span>
                            <span>•</span>
                            <span className="text-amber-400 font-bold">Movie</span>
                          </div>
                        </div>
                      </Link>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Sidebar */}
        <aside className="lg:w-[320px] xl:w-[350px] flex-shrink-0">
          <Sidebar />
        </aside>

      </main>
    </div>
  );
}
