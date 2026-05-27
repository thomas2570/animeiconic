"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Star, ArrowLeft } from "lucide-react";
import api from "@/lib/api";

export default function AnimeList() {
  const [animeList, setAnimeList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const { data } = await api.get('/anime');
        setAnimeList(data.animeList || []);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    fetchAll();
  }, []);

  return (
    <div className="min-h-screen pt-24 pb-20 px-4 md:px-12 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-12">
        <div className="flex flex-col gap-2">
          <h1 className="text-4xl font-black tracking-tighter text-white uppercase">Anime Library</h1>
          <p className="text-gray-400">Explore our full collection of 3D Donghua</p>
        </div>
        <Link href="/" className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors">
          <ArrowLeft size={20} /> Back Home
        </Link>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6">
          {[...Array(10)].map((_, i) => (
            <div key={i} className="aspect-[2/3] bg-white/5 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6">
          {animeList.map((anime) => (
            <Link
              key={anime._id}
              href={`/anime/${anime.slug}`}
              className="group flex flex-col gap-2 transition-transform duration-300 hover:scale-105"
            >
              <div className="aspect-[2/3] relative rounded-lg overflow-hidden border border-white/5 bg-white/5 shadow-2xl">
                <Image
                  src={anime.poster || "https://images.unsplash.com/photo-1541562232579-512a21360020?q=80&w=1287&auto=format&fit=crop"}
                  alt={anime.title}
                  fill
                  className="object-cover"
                  unoptimized
                />
                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-4">
                   <div className="bg-red-600 py-2 rounded font-bold text-sm text-center">View Details</div>
                </div>
              </div>
              <h3 className="font-bold text-sm line-clamp-1 group-hover:text-red-500 transition-colors uppercase">
                {anime.title}
              </h3>
            </Link>
          ))}
        </div>
      )}
      
      {animeList.length === 0 && !loading && (
        <div className="text-center py-20 border border-dashed border-white/10 rounded-2xl bg-white/5">
          <p className="text-gray-500 uppercase font-bold tracking-widest">No anime found in the library.</p>
        </div>
      )}
    </div>
  );
}
