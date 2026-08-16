"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Bookmark } from "lucide-react";
import api from "@/lib/api";
import NetflixHero from "@/components/NetflixHero";
import TrendingScroll from "@/components/TrendingScroll";
import Sidebar from "@/components/Sidebar";

export default function Home() {
  const [groupedReleases, setGroupedReleases] = useState<{ dateStr: string; items: any[] }[]>([]);
  const [heroSlides, setHeroSlides] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [bookmarks, setBookmarks] = useState<string[]>([]);

  useEffect(() => {
    const fetchLatest = async () => {
      try {
        const { data } = await api.get("/episodes/latest?limit=50");
        const items = data || [];
        
        // Group by local date string
        const groups: Record<string, any[]> = {};
        items.forEach((item: any) => {
          const date = new Date(item.episode.createdAt || Date.now());
          // Using a simple date string for grouping like "Sunday, August 16, 2026"
          const dateStr = date.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
          if (!groups[dateStr]) groups[dateStr] = [];
          groups[dateStr].push(item);
        });

        // The API returns sorted by createdAt DESC, so iterating items maintains chronological grouping order
        const sortedGroups: { dateStr: string; items: any[] }[] = [];
        const seen = new Set();
        items.forEach((item: any) => {
          const dateStr = new Date(item.episode.createdAt || Date.now()).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
          if (!seen.has(dateStr)) {
            seen.add(dateStr);
            sortedGroups.push({ dateStr, items: groups[dateStr] });
          }
        });

        setGroupedReleases(sortedGroups);
        if (sortedGroups.length > 0) {
          // Pass only the very latest day's items to Hero
          setHeroSlides(sortedGroups[0].items.slice(0, 8));
        }
      } catch (error) {
        console.error("Error fetching latest releases:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchLatest();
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
    <div className="flex flex-col gap-12 pb-20">
      {/* ── Netflix Hero Slider ────────────────────────────────────────────── */}
      <NetflixHero slides={heroSlides.length > 0 ? heroSlides : undefined} />

      {/* ── Top Trending Horizontal Scroll ─────────────────────────────────── */}
      <section className="px-4 md:px-12 max-w-[1600px] mx-auto w-full">
        <TrendingScroll />
      </section>

      {/* ── Main Layout ──────────────────────────────────────────────────────── */}
      <main className="px-4 md:px-12 max-w-[1600px] mx-auto w-full flex flex-col lg:flex-row gap-10">
        
        {/* Left Column: Latest Releases */}
        <div className="flex-1 flex flex-col gap-12">
          {loading ? (
            <div>
              <div className="flex items-center justify-between mb-8">
                <h2 className="text-2xl font-black uppercase tracking-tighter flex items-center gap-3">
                  <div className="w-1.5 h-8 bg-red-600 rounded-full" />
                  Latest Releases
                </h2>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-6">
                {[...Array(8)].map((_, i) => (
                  <div key={i} className="aspect-[2/3] bg-white/5 rounded-xl animate-pulse" />
                ))}
              </div>
            </div>
          ) : (
            groupedReleases.slice(0, 2).map((group, groupIndex) => (
              <div key={group.dateStr}>
                <div className="flex items-center justify-between mb-8">
                  <h2 className="text-2xl font-black uppercase tracking-tighter flex items-center gap-3">
                    <div className="w-1.5 h-8 bg-red-600 rounded-full" />
                    {groupIndex === 0 ? "Latest Releases" : group.dateStr}
                  </h2>
                  {groupIndex === 0 && (
                    <Link href="/az-list" className="text-red-500 text-xs font-black uppercase hover:underline tracking-widest">
                      View All Series →
                    </Link>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-6">
                  {group.items.slice(0, 8).map((item) => {
                    const anime = item.anime;
                    const episode = item.episode;
                    if (!anime) return null;
                    const isBookmarked = bookmarks.includes(anime._id);
                    return (
                      <div key={anime._id} className="group relative flex flex-col gap-3">
                        <Link href={`/anime/${anime.slug}`} className="block">
                          <div className="aspect-[2/3] relative rounded-xl overflow-hidden border border-white/5 bg-white/5 shadow-lg group-hover:shadow-red-600/10 transition-all duration-500">
                            <Image
                              src={anime.poster || "https://images.unsplash.com/photo-1541562232579-512a21360020?q=80&w=400"}
                              alt={anime.title}
                              fill
                              className="object-cover group-hover:scale-110 transition-transform duration-700"
                              unoptimized
                              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 250px"
                            />
                            
                            {/* Status badge */}
                            <div className={`absolute top-2 left-2 text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-tighter z-10 ${
                              anime.status === 'Ongoing' ? 'bg-green-600 text-white' : 'bg-red-600 text-white'
                            }`}>
                              {anime.status}
                            </div>

                            {/* Hover overlay */}
                            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-3 gap-2">
                               <div className="bg-red-600 py-1.5 rounded-lg font-black text-[10px] text-center uppercase tracking-widest transform translate-y-2 group-hover:translate-y-0 transition-transform">
                                 Watch Now
                               </div>
                            </div>

                            {/* Bookmark button */}
                            <button
                              onClick={(e) => toggleBookmark(e, anime)}
                              className={`absolute top-2 right-2 w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                                isBookmarked
                                  ? "bg-red-600 text-white"
                                  : "bg-black/60 text-white opacity-0 group-hover:opacity-100 hover:bg-red-600"
                              }`}
                            >
                              <Bookmark size={14} className={isBookmarked ? "fill-white" : ""} />
                            </button>
                          </div>

                          <div className="mt-2 space-y-1">
                            <h3 className="font-bold text-sm line-clamp-1 group-hover:text-red-500 transition-colors uppercase tracking-tight">
                              {anime.title}
                            </h3>
                            <div className="text-[10px] text-gray-500 flex items-center gap-2 font-bold">
                              <span>{anime.releaseYear}</span>
                              <span>•</span>
                              <span className="text-red-500/80">EP {episode.episodeNumber || '?'}</span>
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
        </div>

        {/* Right Column: Sidebar */}
        <aside className="lg:w-[350px]">
          <Sidebar />
        </aside>

      </main>
    </div>
  );
}
