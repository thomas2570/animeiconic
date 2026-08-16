"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { Star, ChevronLeft, ChevronRight, LayoutGrid } from "lucide-react";
import api from "@/lib/api";

const GENRES = [
  "Action", "Adventure", "Fantasy", "Martial Arts", "Cultivation",
  "Romance", "Comedy", "Supernatural", "Historical", "Mystery",
  "Demons", "School", "Magic", "Sci-Fi",
];

function DonghuaBrowseContent() {
  const searchParams = useSearchParams();
  const [animeList, setAnimeList] = useState<any[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [genre, setGenre] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("latest");
  const limit = 60;

  const fetchAnime = async (p: number, g: string, s: string, sortBy: string) => {
    setLoading(true);
    try {
      const params: any = { limit, page: p };
      if (g) params.genre = g;
      if (s) params.status = s;
      const { data } = await api.get("/anime", { params });
      setAnimeList(data.animeList || []);
      setTotalPages(Math.max(data.totalPages || 1, 1));
    } catch (error) {
      console.error("Error fetching anime:", error);
    } finally {
      setLoading(false);
    }
  };

  // URL params → state (genre filter from /genres links)
  useEffect(() => {
    const g = searchParams.get("genre") || "";
    setGenre(g);
    setPage(1);
    fetchAnime(1, g, status, sort);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const applyFilters = (p: number, g: string, s: string) => {
    setPage(p);
    setGenre(g);
    setStatus(s);
    fetchAnime(p, g, s, sort);
  };

  const goPage = (p: number) => {
    if (p < 1 || p > totalPages) return;
    setPage(p);
    fetchAnime(p, genre, status, sort);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="pt-24 pb-20 px-4 md:px-12 max-w-[1600px] mx-auto flex flex-col gap-8">
      {/* Header */}
      <div className="flex flex-col gap-3">
        <h1 className="text-3xl md:text-4xl font-black tracking-tighter text-white uppercase flex items-center gap-3">
          <LayoutGrid className="text-[#00cc4c]" size={32} /> All Donghua
        </h1>
        <p className="text-gray-400 text-sm">
          Browse the full donghua catalog — {totalPages * limit}+ titles, updated automatically from donghuafun.com
        </p>
      </div>

      {/* Filters */}
      <div className="bg-[#1d1e20] border border-white/5 rounded-xl p-4 flex flex-col gap-3">
        {/* Genre chips */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => applyFilters(1, "", status)}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
              !genre ? "bg-[#00cc4c] text-black" : "bg-white/5 border border-white/10 text-gray-400 hover:text-white hover:bg-white/10"
            }`}
          >
            All
          </button>
          {GENRES.map((g) => (
            <button
              key={g}
              onClick={() => applyFilters(1, g, status)}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
                genre === g ? "bg-[#00cc4c] text-black" : "bg-white/5 border border-white/10 text-gray-400 hover:text-white hover:bg-white/10"
              }`}
            >
              {g}
            </button>
          ))}
        </div>
        {/* Status filter */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-black uppercase tracking-widest text-gray-500">Status:</span>
          {["", "Ongoing", "Completed"].map((s) => (
            <button
              key={s || "all"}
              onClick={() => applyFilters(1, genre, s)}
              className={`px-3 py-1 rounded-md text-xs font-bold transition-all ${
                status === s ? "bg-[#ffd175] text-black" : "bg-white/5 border border-white/10 text-gray-400 hover:text-white"
              }`}
            >
              {s || "All"}
            </button>
          ))}
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {[...Array(18)].map((_, i) => (
            <div key={i} className="aspect-[2/3] bg-white/5 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : animeList.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {animeList.map((anime) => (
            <Link key={anime._id} href={`/anime/${anime.slug}`} className="group flex flex-col gap-2">
              <div className="df-card aspect-[2/3]">
                <Image
                  src={anime.poster || ""}
                  alt={anime.title}
                  fill
                  className="object-cover group-hover:scale-110 transition-transform duration-700"
                  unoptimized
                  sizes="(max-width: 640px) 50vw, 200px"
                />
                <div className={`absolute top-2 left-2 text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                  anime.status === 'Ongoing' ? 'bg-[#00cc4c] text-black' : 'bg-red-600 text-white'
                }`}>
                  {anime.status}
                </div>
                <div className="absolute bottom-2 right-2 bg-black/70 text-[#ffd175] text-[10px] font-black px-1.5 py-0.5 rounded flex items-center gap-1">
                  <Star size={9} className="fill-[#ffd175]" />{anime.rating || "8.5"}
                </div>
              </div>
              <h3 className="text-xs font-bold text-gray-300 group-hover:text-[#00cc4c] transition-colors line-clamp-2">
                {anime.title}
              </h3>
              <div className="text-[10px] text-gray-500 font-bold">
                {anime.releaseYear} · {anime.episodeCount || "?"} EP
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="py-20 text-center text-gray-500 font-bold uppercase tracking-widest">
          No anime found for this filter
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-4">
          <button
            onClick={() => goPage(page - 1)}
            disabled={page <= 1}
            className="w-10 h-10 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center hover:bg-[#00cc4c] hover:text-black transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ChevronLeft size={18} />
          </button>
          {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
            // window around current page
            let p = page;
            if (totalPages > 7) {
              if (page <= 4) p = i + 1;
              else if (page >= totalPages - 3) p = totalPages - 6 + i;
              else p = page - 3 + i;
            } else {
              p = i + 1;
            }
            return (
              <button
                key={p}
                onClick={() => goPage(p)}
                className={`w-10 h-10 rounded-lg text-sm font-bold transition-all ${
                  p === page ? "bg-[#00cc4c] text-black shadow-lg shadow-[#00cc4c]/30" : "bg-white/5 border border-white/10 text-gray-400 hover:text-white hover:bg-white/10"
                }`}
              >
                {p}
              </button>
            );
          })}
          <button
            onClick={() => goPage(page + 1)}
            disabled={page >= totalPages}
            className="w-10 h-10 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center hover:bg-[#00cc4c] hover:text-black transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      )}
    </div>
  );
}

export default function DonghuaBrowsePage() {
  return (
    <Suspense fallback={<div className="h-screen bg-[#111319] flex items-center justify-center text-white pt-20">Loading...</div>}>
      <DonghuaBrowseContent />
    </Suspense>
  );
}
