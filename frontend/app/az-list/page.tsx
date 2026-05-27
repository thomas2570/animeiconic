"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { Search, Star } from "lucide-react";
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
        const { data } = await api.get("/anime?limit=200");
        setAnimeList(data.animeList || []);
      } catch (e) { console.error(e); }
      finally { setLoading(false); }
    };
    fetch();
  }, []);

  const filtered = search
    ? animeList.filter(a => a.title?.toLowerCase().includes(search.toLowerCase()))
    : animeList.filter(a => {
        if (activeLetter === "#") return /^[^a-zA-Z]/.test(a.title || "");
        return a.title?.toUpperCase().startsWith(activeLetter);
      });

  return (
    <div className="min-h-screen pt-28 pb-20 px-4 md:px-8 max-w-[1400px] mx-auto flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-black tracking-tighter text-white uppercase border-l-4 border-red-600 pl-4">A–Z Anime List</h1>
        <p className="text-gray-400 text-sm pl-5">Browse all {animeList.length} titles alphabetically</p>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
        <input type="text" placeholder="Quick search..." value={search} onChange={e => setSearch(e.target.value)}
          className="bg-white/5 border border-white/10 rounded-full py-2.5 pl-10 pr-4 text-sm w-full focus:outline-none focus:ring-2 focus:ring-red-600 text-white" />
      </div>

      {/* Alphabet Filter */}
      {!search && (
        <div className="flex flex-wrap gap-2">
          {ALPHABET.map(letter => (
            <button key={letter} onClick={() => setActiveLetter(letter)}
              className={`w-9 h-9 rounded-lg text-sm font-bold transition-all ${
                activeLetter === letter ? "bg-red-600 text-white shadow-lg shadow-red-600/30" : "bg-white/5 border border-white/10 text-gray-400 hover:text-white hover:bg-white/10"
              }`}>
              {letter}
            </button>
          ))}
        </div>
      )}

      {/* Results */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {[...Array(12)].map((_, i) => <div key={i} className="aspect-[2/3] bg-white/5 rounded-xl animate-pulse" />)}
        </div>
      ) : filtered.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {filtered.map(anime => (
            <Link key={anime._id} href={`/anime/${anime.slug}`}
              className="group flex flex-col gap-2 hover:scale-105 transition-transform duration-300">
              <div className="aspect-[2/3] relative rounded-xl overflow-hidden bg-white/5 border border-white/5">
                <Image src={anime.poster || "https://images.unsplash.com/photo-1541562232579-512a21360020?q=80&w=400"} alt={anime.title} fill className="object-cover" unoptimized />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-3">
                  <div className="bg-red-600 text-white text-xs font-bold px-2 py-1 rounded-lg w-full text-center">Watch Now</div>
                </div>
                <div className="absolute top-2 right-2 bg-black/60 text-yellow-400 text-[10px] font-bold px-1.5 py-0.5 rounded flex items-center gap-1">
                  <Star size={8} className="fill-yellow-400" />{anime.rating || "?"}
                </div>
              </div>
              <h3 className="text-xs font-bold text-gray-300 group-hover:text-white transition-colors line-clamp-2">{anime.title}</h3>
            </Link>
          ))}
        </div>
      ) : (
        <div className="py-20 text-center flex flex-col items-center gap-4">
          <p className="text-gray-400 text-lg">No anime found for &ldquo;{search || activeLetter}&rdquo;</p>
          <p className="text-gray-600 text-sm">Try syncing more content from your Dailymotion channel.</p>
        </div>
      )}
    </div>
  );
}
