"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { Search, Star, Play } from "lucide-react";
import api from "@/lib/api";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ#".split("");

export default function AZListPage() {
  const [animeList, setAnimeList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeLetter, setActiveLetter] = useState("A");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const fetch = async () => {
      try {
        const { data } = await api.get("/anime?limit=500");
        setAnimeList(data.animeList || []);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, []);

  const filtered = search
    ? animeList.filter((a) => a.title?.toLowerCase().includes(search.toLowerCase()))
    : animeList.filter((a) => {
        if (activeLetter === "#") return /^[^a-zA-Z]/.test(a.title || "");
        return a.title?.toUpperCase().startsWith(activeLetter);
      });

  return (
    <div className="min-h-screen py-4 sm:py-6 pb-20 px-3 sm:px-6 md:px-8 max-w-[1500px] mx-auto flex flex-col gap-4 sm:gap-6">
      <div className="flex flex-col gap-1 border-b border-white/5 pb-3">
        <h1 className="text-xl sm:text-2xl md:text-3xl font-black tracking-tight text-white uppercase border-l-3 border-[#00cc4c] pl-3">
          A–Z Donghua Directory
        </h1>
        <p className="text-gray-400 text-xs pl-3">
          Browse all {animeList.length} Donghua series alphabetically
        </p>
      </div>

      {/* Quick Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={15} />
        <input
          type="text"
          placeholder="Filter by name..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="bg-white/5 border border-white/10 rounded-full py-1.5 pl-9 pr-4 text-xs w-full focus:outline-none focus:ring-1 focus:ring-[#00cc4c] text-white"
        />
        {search && (
          <button
            onClick={() => setSearch("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white text-xs font-bold"
          >
            ✕
          </button>
        )}
      </div>

      {/* Alphabet Filter (responsive compact grid) */}
      {!search && (
        <div className="flex flex-wrap gap-1 sm:gap-1.5">
          {ALPHABET.map((letter) => (
            <button
              key={letter}
              onClick={() => setActiveLetter(letter)}
              className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeLetter === letter
                  ? "bg-[#00cc4c] text-black shadow-md font-black"
                  : "bg-white/5 border border-white/10 text-gray-300 hover:text-white hover:bg-white/10"
              }`}
            >
              {letter}
            </button>
          ))}
        </div>
      )}

      {/* Anime Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5 sm:gap-3.5">
          {[...Array(12)].map((_, i) => (
            <div key={i} className="aspect-[2/3] bg-white/5 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-16 text-center text-gray-500 text-xs">
          No Donghua found under &quot;{search || activeLetter}&quot;.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5 sm:gap-3.5 md:gap-4">
          {filtered.map((anime) => (
            <Link
              key={anime._id}
              href={`/anime/${anime.slug}`}
              className="group flex flex-col gap-1.5 relative"
            >
              <div className="aspect-[2/3] relative rounded-xl overflow-hidden bg-[#1e2027] border border-white/10 group-hover:border-[#00cc4c]/50 transition-all duration-200 shadow-sm">
                <Image
                  src={anime.poster || "https://images.unsplash.com/photo-1541562232579-512a21360020?q=80&w=400"}
                  alt={anime.title}
                  fill
                  className="object-cover group-hover:scale-108 transition-transform duration-300"
                  unoptimized
                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 180px"
                />
                <div className="absolute top-1.5 left-1.5 z-10">
                  <span className={`text-[8px] font-black px-1.5 py-0.2 rounded-full uppercase ${
                    anime.status === "Completed" ? "bg-red-600 text-white" : "bg-[#00cc4c] text-black"
                  }`}>
                    {anime.status || "Ongoing"}
                  </span>
                </div>
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <Play size={20} className="fill-white text-white" />
                </div>
              </div>
              <div className="px-0.5">
                <h3 className="font-bold text-xs truncate text-gray-200 group-hover:text-[#00cc4c] transition-colors">
                  {anime.title}
                </h3>
                <div className="text-[10px] text-gray-500 flex items-center gap-1 font-semibold">
                  <span>{anime.releaseYear || 2024}</span>
                  {anime.rating && (
                    <>
                      <span>•</span>
                      <span className="text-amber-400">★ {anime.rating}</span>
                    </>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
