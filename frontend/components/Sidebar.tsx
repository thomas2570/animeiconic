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
        // In a real app, you'd have specific endpoints for weekly/monthly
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
    <div className="flex flex-col gap-10">
      {/* Trending Widget */}
      <section className="bg-[#0a0a0a] rounded-2xl border border-white/5 overflow-hidden">
        <div className="p-5 border-b border-white/5 flex items-center justify-between">
          <h3 className="font-black flex items-center gap-2 text-sm uppercase tracking-widest">
            <TrendingUp size={18} className="text-red-600" /> Top Trending
          </h3>
        </div>
        
        {/* Tabs */}
        <div className="flex bg-white/5 p-1 mx-4 mt-4 rounded-lg">
          {["weekly", "monthly", "all"].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab as any)}
              className={`flex-1 py-1.5 text-[10px] font-black uppercase rounded-md transition-all ${
                activeTab === tab ? "bg-red-600 text-white shadow-lg" : "text-gray-500 hover:text-gray-300"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="p-4 space-y-4">
          {loading ? (
            [1, 2, 3].map((i) => (
              <div key={i} className="flex gap-3 animate-pulse">
                <div className="w-12 h-16 bg-white/5 rounded-lg" />
                <div className="flex-1 space-y-2 py-1">
                  <div className="h-3 bg-white/5 rounded w-3/4" />
                  <div className="h-3 bg-white/5 rounded w-1/2" />
                </div>
              </div>
            ))
          ) : (
            trending.map((anime, idx) => (
              <Link
                key={anime._id}
                href={`/anime/${anime.slug}`}
                className="flex gap-4 group/item"
              >
                <div className="relative flex-shrink-0">
                  <div className="w-12 h-16 relative rounded-lg overflow-hidden border border-white/10">
                    <Image
                      src={anime.poster || "https://images.unsplash.com/photo-1541562232579-512a21360020?q=80&w=200"}
                      alt={anime.title}
                      fill
                      className="object-cover"
                      unoptimized
                      sizes="48px"
                    />
                  </div>
                  <div className="absolute -top-2 -left-2 w-5 h-5 bg-red-600 text-white text-[10px] font-black rounded-full flex items-center justify-center shadow-lg border border-black">
                    {idx + 1}
                  </div>
                </div>
                <div className="flex flex-col justify-center gap-1 min-w-0">
                  <h4 className="text-xs font-bold text-white group-hover/item:text-red-500 transition-colors truncate">
                    {anime.title}
                  </h4>
                  <div className="flex items-center gap-2 text-[10px] text-gray-500 font-bold">
                    <span className="flex items-center gap-0.5">
                      <Star size={10} className="text-yellow-500 fill-yellow-500" />
                      {anime.rating || "8.5"}
                    </span>
                    <span>•</span>
                    <span>ONA</span>
                  </div>
                </div>
              </Link>
            ))
          )}
        </div>
        
        <Link href="/trending" className="flex items-center justify-center gap-2 p-3 bg-white/5 hover:bg-white/10 text-[10px] font-black uppercase transition-all">
          View Ranking <ArrowRight size={12} />
        </Link>
      </section>

      {/* Genres Widget */}
      <section className="bg-[#0a0a0a] rounded-2xl border border-white/5 p-5">
        <h3 className="font-black flex items-center gap-2 text-sm uppercase tracking-widest mb-6">
          <Hash size={18} className="text-red-600" /> Genres
        </h3>
        <div className="flex flex-wrap gap-2">
          {GENRES.map((genre) => (
            <Link
              key={genre}
              href={`/genres/${genre.toLowerCase()}`}
              className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/5 text-[10px] font-bold hover:bg-red-600 hover:border-red-600 hover:text-white transition-all transform active:scale-90"
            >
              {genre}
            </Link>
          ))}
        </div>
      </section>

      {/* Socials / Join Discord */}
      <section className="relative h-32 rounded-2xl overflow-hidden group cursor-pointer">
        <Image 
          src="https://images.unsplash.com/photo-1614680376593-902f74cf0d41?q=80&w=400&auto=format&fit=crop" 
          alt="Discord" 
          fill 
          className="object-cover brightness-50 group-hover:scale-110 transition-transform duration-500"
          sizes="350px"
        />
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
          <span className="text-[10px] font-black uppercase tracking-widest opacity-80">Join Our Community</span>
          <h4 className="text-xl font-black italic">DISCORD SERVER</h4>
        </div>
      </section>
    </div>
  );
}
