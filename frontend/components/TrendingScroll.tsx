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
      const scrollTo = direction === "left" ? scrollLeft - clientWidth * 0.75 : scrollLeft + clientWidth * 0.75;
      scrollRef.current.scrollTo({ left: scrollTo, behavior: "smooth" });
    }
  };

  if (trending.length === 0) return null;

  return (
    <section className="relative group">
      {/* Header */}
      <div className="flex items-center justify-between mb-3 sm:mb-5">
        <div className="flex items-center gap-2 sm:gap-2.5">
          <div className="w-1 sm:w-1.5 h-5 sm:h-7 bg-[#00cc4c] rounded-full" />
          <h2 className="text-base sm:text-xl md:text-2xl font-black uppercase tracking-tight text-white">
            Popular Today
          </h2>
        </div>
        <div className="flex gap-1.5 sm:gap-2">
          <button
            onClick={() => scroll("left")}
            aria-label="Scroll left"
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center hover:bg-[#00cc4c] hover:text-black hover:border-[#00cc4c] transition-all cursor-pointer active:scale-90"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            onClick={() => scroll("right")}
            aria-label="Scroll right"
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center hover:bg-[#00cc4c] hover:text-black hover:border-[#00cc4c] transition-all cursor-pointer active:scale-90"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* Horizontal Cards Scroll */}
      <div
        ref={scrollRef}
        className="flex gap-2.5 sm:gap-3.5 md:gap-4 overflow-x-auto no-scrollbar scroll-smooth pb-2"
      >
        {trending.map((anime) => (
          <Link
            key={anime._id}
            href={`/anime/${anime.slug}`}
            className="flex-shrink-0 w-[125px] sm:w-[160px] md:w-[200px] group/card relative flex flex-col gap-1.5"
          >
            <div className="aspect-[2/3] relative rounded-xl overflow-hidden border border-white/10 bg-[#1f2029] shadow-md group-hover/card:border-[#00cc4c]/50 transition-all duration-300">
              <Image
                src={anime.poster || "https://images.unsplash.com/photo-1541562232579-512a21360020?q=80&w=400"}
                alt={anime.title}
                fill
                className="object-cover group-hover/card:scale-108 transition-transform duration-500"
                unoptimized
                referrerPolicy="no-referrer"
                sizes="(max-width: 640px) 125px, (max-width: 768px) 160px, 200px"
              />

              {/* Quality & Type Badges */}
              <div className="absolute top-2 left-2 flex flex-col gap-1 z-10">
                <span className="bg-yellow-500 text-black text-[8px] sm:text-[9px] font-black px-1.5 py-0.2 rounded uppercase tracking-tighter">
                  4K
                </span>
                <span className="bg-[#00cc4c] text-black text-[8px] sm:text-[9px] font-black px-1.5 py-0.2 rounded uppercase tracking-tighter">
                  DONGHUA
                </span>
              </div>

              {/* Status Badge */}
              <div
                className={`absolute top-2 right-2 text-[8px] sm:text-[9px] font-bold px-1.5 py-0.2 rounded-full z-10 shadow-sm ${
                  anime.status === "Ongoing" ? "bg-green-600 text-white" : "bg-red-600 text-white"
                }`}
              >
                {anime.status}
              </div>

              {/* Overlay with Watch Button */}
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent opacity-0 group-hover/card:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-2.5 z-20">
                <div className="bg-[#00cc4c] py-1 rounded-lg font-black text-[9px] sm:text-[10px] text-black text-center uppercase tracking-wider flex items-center justify-center gap-1">
                  <Play size={10} className="fill-black" /> Watch
                </div>
              </div>
            </div>

            {/* Title & Rating */}
            <div className="flex flex-col gap-0.5 px-0.5">
              <h3 className="font-bold text-xs sm:text-sm text-gray-200 line-clamp-1 group-hover/card:text-[#00cc4c] transition-colors">
                {anime.title}
              </h3>
              <div className="flex items-center justify-between text-[10px] text-gray-400 font-semibold">
                <span className="flex items-center gap-0.5 text-amber-400">
                  <Star size={10} className="fill-amber-400" /> {anime.rating || 6.5}
                </span>
                <span className="text-[9px] text-[#00cc4c] uppercase font-bold">Sub</span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
