"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Star, Trophy, ArrowLeft, TrendingUp } from "lucide-react";
import api from "@/lib/api";

export default function RankingsPage() {
  const [animeList, setAnimeList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"rating" | "latest" | "completed">("rating");

  useEffect(() => {
    const fetchRankings = async () => {
      setLoading(true);
      try {
        const params: any = { limit: 50 };
        if (tab === "completed") params.status = "Completed";
        const { data } = await api.get("/anime", { params });
        let list = data.animeList || [];
        if (tab === "rating") list = [...list].sort((a, b) => (b.rating || 0) - (a.rating || 0));
        setAnimeList(list);
      } catch (error) {
        console.error("Error fetching rankings:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchRankings();
  }, [tab]);

  const medal = (idx: number) =>
    idx === 0 ? "bg-[#ffd175] text-black" : idx === 1 ? "bg-gray-300 text-black" : idx === 2 ? "bg-[#e3b561] text-black" : "bg-white/10 text-gray-400";

  return (
    <div className="pt-24 pb-20 px-4 md:px-12 max-w-[1400px] mx-auto flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl md:text-4xl font-black tracking-tighter text-white uppercase flex items-center gap-3">
          <Trophy className="text-[#ffd175]" size={34} /> Rankings
        </h1>
        <Link href="/" className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors text-sm">
          <ArrowLeft size={18} /> Back Home
        </Link>
      </div>

      {/* Tabs */}
      <div className="flex bg-[#1d1e20] p-1 rounded-xl border border-white/5 w-fit">
        {([
          ["rating", "Top Rated"],
          ["latest", "Latest"],
          ["completed", "Completed"],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-6 py-2.5 text-xs font-black uppercase rounded-lg transition-all ${
              tab === key ? "bg-[#00cc4c] text-black shadow-lg" : "text-gray-400 hover:text-white"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[...Array(10)].map((_, i) => (
            <div key={i} className="h-20 bg-white/5 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {animeList.map((anime, idx) => (
            <Link
              key={anime._id}
              href={`/anime/${anime.slug}`}
              className="group flex items-center gap-4 bg-[#1d1e20] border border-white/5 rounded-xl p-3 hover:border-[#00cc4c]/50 hover:bg-[#26282c] transition-all"
            >
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center font-black text-sm flex-shrink-0 ${medal(idx)}`}>
                {idx + 1}
              </div>
              <div className="w-14 h-19 aspect-[2/3] relative rounded-lg overflow-hidden border border-white/10 flex-shrink-0">
                <Image src={anime.poster || ""} alt={anime.title} fill className="object-cover group-hover:scale-110 transition-transform" unoptimized sizes="56px" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-sm group-hover:text-[#00cc4c] transition-colors truncate">{anime.title}</h3>
                <div className="flex items-center gap-3 text-[11px] text-gray-500 font-bold mt-0.5">
                  <span className="flex items-center gap-1">
                    <Star size={10} className="text-[#ffd175] fill-[#ffd175]" /> {anime.rating || "8.5"}
                  </span>
                  <span>•</span>
                  <span>{anime.releaseYear}</span>
                  <span>•</span>
                  <span className="text-[#00cc4c]">{anime.status}</span>
                </div>
              </div>
              <div className="text-right hidden sm:block">
                <div className="text-[10px] text-gray-500 font-black uppercase tracking-widest flex items-center gap-1 justify-end">
                  <TrendingUp size={11} className="text-[#00cc4c]" /> EPISODES
                </div>
                <div className="text-lg font-black text-[#ffd175]">{anime.episodeCount || "?"}</div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
