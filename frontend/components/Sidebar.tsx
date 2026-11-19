"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { TrendingUp, Hash, ArrowRight, Star } from "lucide-react";
import api from "@/lib/api";

interface TrendingMini {
  _id: string;
  title: string;
  slug: string;
  poster: string;
  rating: number;
}

const GENRES = [
  "Action", "Fantasy", "Martial Arts", "Adventure", "Cultivation", 
  "Romance", "Supernatural", "Mystery", "Comedy", "Historical"
];

export default function Sidebar() {
  const [activeTab, setActiveTab] = useState<"weekly" | "monthly" | "all">("weekly");
  const [trending, setTrending] = useState<TrendingMini[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTrending = async () => {
      setLoading(true);
      try {
        const { data } = await api.get("/anime?limit=5");
        setTrending(data.animeList || []);
      } catch (err) {
        console.error("Error fetching sidebar trending:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchTrending();
  }, [activeTab]);

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      {/* Trending Widget */}
      <section className="bg-[#15161c] rounded-2xl border border-white/5 overflow-hidden shadow-lg">
        <div className="p-3.5 sm:p-4 border-b border-white/5 flex items-center justify-between">
          <h3 className="font-black flex items-center gap-2 text-xs sm:text-sm uppercase tracking-wider text-white">
            <TrendingUp size={16} className="text-[#00cc4c]" /> Top Trending
          </h3>
        </div>
        
        {/* Tabs */}
        <div className="flex bg-white/5 p-1 mx-3 sm:mx-4 mt-3 rounded-lg">
          {["weekly", "monthly", "all"].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab as any)}
              className={`flex-1 py-1 text-[9px] sm:text-[10px] font-black uppercase rounded-md transition-all cursor-pointer ${
                activeTab === tab ? "bg-[#00cc4c] text-black shadow-md font-extrabold" : "text-gray-400 hover:text-white"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="p-3 sm:p-4 space-y-3">
          {loading ? (
            [1, 2, 3].map((i) => (
              <div key={i} className="flex gap-2.5 animate-pulse">
                <div className="w-10 h-14 bg-white/5 rounded-lg" />
                <div className="flex-1 space-y-1.5 py-1">
                  <div className="h-3 bg-white/5 rounded w-3/4" />
                  <div className="h-2.5 bg-white/5 rounded w-1/2" />
                </div>
              </div>
            ))
          ) : (
            trending.map((anime, idx) => (
              <Link
                key={anime._id}
                href={`/anime/${anime.slug}`}
                className="flex gap-3 group/item items-center p-1 rounded-xl hover:bg-white/5 transition-colors"
              >
                <div className="relative flex-shrink-0">
                  <div className="w-10 h-14 relative rounded-lg overflow-hidden border border-white/10 bg-black">
                    <Image
                      src={anime.poster || "https://images.unsplash.com/photo-1541562232579-512a21360020?q=80&w=200"}
                      alt={anime.title}
                      fill
                      className="object-cover group-hover/item:scale-108 transition-transform"
                      unoptimized
                      referrerPolicy="no-referrer"
                      sizes="40px"
                    />
                  </div>
                  <div className="absolute -top-1.5 -left-1.5 w-4 h-4 bg-[#00cc4c] text-black text-[9px] font-black rounded-full flex items-center justify-center shadow-md">
                    {idx + 1}
                  </div>
                </div>
                <div className="flex flex-col justify-center gap-0.5 min-w-0 flex-1">
                  <h4 className="text-xs font-bold text-gray-200 group-hover/item:text-[#00cc4c] transition-colors truncate">
                    {anime.title}
                  </h4>
                  <div className="flex items-center gap-1.5 text-[9px] text-gray-400 font-semibold">
                    <span className="flex items-center gap-0.5 text-amber-400">
                      <Star size={9} className="fill-amber-400" />
                      {anime.rating || "8.5"}
                    </span>
                    <span>•</span>
                    <span className="text-[#00cc4c]">Donghua</span>
                  </div>
                </div>
              </Link>
            ))
          )}
        </div>
        
        <Link
          href="/az-list"
          className="flex items-center justify-center gap-1.5 p-2.5 bg-white/5 hover:bg-white/10 text-[10px] font-black uppercase text-[#00cc4c] transition-all"
        >
          View Full Catalog <ArrowRight size={11} />
        </Link>
      </section>

      {/* Genres Widget */}
      <section className="bg-[#15161c] rounded-2xl border border-white/5 p-3.5 sm:p-4 shadow-lg">
        <h3 className="font-black flex items-center gap-2 text-xs sm:text-sm uppercase tracking-wider text-white mb-3">
          <Hash size={15} className="text-[#00cc4c]" /> Popular Genres
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {GENRES.map((genre) => (
            <Link
              key={genre}
              href={`/genres/${genre.toLowerCase()}`}
              className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/5 text-[10px] font-bold text-gray-300 hover:bg-[#00cc4c] hover:border-[#00cc4c] hover:text-black transition-all cursor-pointer active:scale-95"
            >
              {genre}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
