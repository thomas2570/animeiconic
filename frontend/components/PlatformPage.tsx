"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { Tv, ExternalLink, Play, Star } from "lucide-react";
import api from "@/lib/api";

interface PlatformPageProps {
  platform: "Tencent" | "YouKu";
  color: string;
  logo: string;
  description: string;
}

export function PlatformPage({ platform, color, logo, description }: PlatformPageProps) {
  const [animeList, setAnimeList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      try {
        const { data } = await api.get(`/anime?limit=100`);
        // Filter by source or show all (future: tag by platform)
        setAnimeList(data.animeList || []);
      } catch (e) { console.error(e); }
      finally { setLoading(false); }
    };
    fetch();
  }, []);

  return (
    <div className="min-h-screen pt-28 pb-20 px-4 md:px-8 max-w-[1400px] mx-auto flex flex-col gap-8">
      {/* Platform Header */}
      <div className="flex items-center gap-6 bg-[#0f0f0f] border border-white/10 rounded-2xl p-6">
        <div className={`w-16 h-16 rounded-xl flex items-center justify-center text-3xl`} style={{ backgroundColor: color + '20', border: `1px solid ${color}40` }}>
          {logo}
        </div>
        <div className="flex-1">
          <h1 className="text-2xl font-black text-white">{platform} Anime</h1>
          <p className="text-gray-400 text-sm mt-1">{description}</p>
        </div>
      </div>

      {/* Content */}
      <div>
        <h2 className="text-xl font-bold mb-6 border-l-4 pl-4" style={{ borderColor: color }}>
          Available on our platform
        </h2>
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {[...Array(12)].map((_, i) => <div key={i} className="aspect-[2/3] bg-white/5 rounded-xl animate-pulse" />)}
          </div>
        ) : animeList.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {animeList.map(anime => (
              <Link key={anime._id} href={`/anime/${anime.slug}`}
                className="group flex flex-col gap-2 hover:scale-105 transition-transform duration-300">
                <div className="aspect-[2/3] relative rounded-xl overflow-hidden bg-white/5 border border-white/5">
                  <Image src={anime.poster || "https://images.unsplash.com/photo-1541562232579-512a21360020?q=80&w=400"}
                    alt={anime.title} fill className="object-cover" unoptimized sizes="200px" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-3">
                    <div className="bg-red-600 text-white text-xs font-bold px-2 py-1 rounded-lg w-full text-center flex items-center justify-center gap-1">
                      <Play size={10} className="fill-white" /> Watch
                    </div>
                  </div>
                  <div className="absolute top-2 left-2 px-1.5 py-0.5 rounded text-[10px] font-black"
                    style={{ backgroundColor: color + '90', color: 'white' }}>
                    {platform.toUpperCase()}
                  </div>
                </div>
                <h3 className="text-xs font-bold text-gray-300 group-hover:text-white transition-colors line-clamp-2">{anime.title}</h3>
              </Link>
            ))}
          </div>
        ) : (
          <div className="py-20 text-center">
            <Tv size={48} className="text-gray-700 mx-auto mb-4" />
            <p className="text-gray-400">No content yet. Sync your Dailymotion channel to add shows.</p>
          </div>
        )}
      </div>
    </div>
  );
}
