"use client";

import { useEffect, useState, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Star, Play } from "lucide-react";
import api from "@/lib/api";

interface TrendingItem {
  _id: string;
  title: string;
  slug: string;
  poster: string;
  rating: number;
  status: string;
}

export default function TrendingScroll() {
  const [trending, setTrending] = useState<TrendingItem[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchTrending = async () => {
      try {
        const { data } = await api.get("/anime?limit=10");
        setTrending(data.animeList || []);
      } catch (err) {
        console.error("Error fetching trending:", err);
      }
    };
    fetchTrending();
  }, []);

  const scroll = (direction: "left" | "right") => {
    if (scrollRef.current) {
      const { scrollLeft, clientWidth } = scrollRef.current;
      const scrollTo = direction === "left" ? scrollLeft - clientWidth : scrollLeft + clientWidth;
      scrollRef.current.scrollTo({ left: scrollTo, behavior: "smooth" });
    }
  };

  if (trending.length === 0) return null;

  return (
    <section className="relative group">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-1.5 h-8 bg-red-600 rounded-full" />
          <h2 className="text-2xl font-black uppercase tracking-tight">Popular Today</h2>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => scroll("left")}
            className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center hover:bg-red-600 transition-all active:scale-90"
          >
            <ChevronLeft size={20} />
          </button>
          <button
            onClick={() => scroll("right")}
            className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center hover:bg-red-600 transition-all active:scale-90"
          >
            <ChevronRight size={20} />
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex gap-4 overflow-x-auto no-scrollbar scroll-smooth pb-4"
      >
        {trending.map((anime) => (
          <Link
            key={anime._id}
            href={`/anime/${anime.slug}`}
            className="flex-shrink-0 w-[200px] md:w-[240px] group/card relative"
          >
            <div className="aspect-[2/3] relative rounded-xl overflow-hidden border border-white/5 shadow-2xl ring-1 ring-white/5 bg-white/5">
              <Image
                src={anime.poster || "https://images.unsplash.com/photo-1541562232579-512a21360020?q=80&w=400"}
                alt={anime.title}
                fill
                className="object-cover group-hover/card:scale-110 transition-transform duration-700"
                unoptimized
                sizes="(max-width: 768px) 200px, 240px"
              />
              
              {/* Badges */}
              <div className="absolute top-3 left-3 flex flex-col gap-1.5 z-10">
                <span className="bg-yellow-500 text-black text-[10px] font-black px-1.5 py-0.5 rounded uppercase tracking-tighter">4K</span>
                <span className="bg-blue-600 text-white text-[10px] font-black px-1.5 py-0.5 rounded uppercase tracking-tighter">SUB</span>
              </div>

              {/* Status Badge */}
              <div className={`absolute top-3 right-3 text-[10px] font-bold px-2 py-0.5 rounded-full z-10 shadow-lg ${
                anime.status === 'Ongoing' ? 'bg-green-600 text-white' : 'bg-red-600 text-white'
              }`}>
                {anime.status}
              </div>

              {/* Hover Overlay */}
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent opacity-0 group-hover/card:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-4">
                <div className="bg-red-600 w-10 h-10 rounded-full flex items-center justify-center shadow-xl shadow-red-600/40 mb-3 transform translate-y-4 group-hover/card:translate-y-0 transition-transform">
                  <Play size={20} className="fill-white ml-1" />
                </div>
                <div className="flex items-center gap-1.5 mb-1">
                  <Star size={12} className="text-yellow-500 fill-yellow-500" />
                  <span className="text-xs font-bold">{anime.rating || "8.5"}</span>
                </div>
                <h3 className="font-black text-white text-sm line-clamp-2 leading-tight uppercase">
                  {anime.title}
                </h3>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
