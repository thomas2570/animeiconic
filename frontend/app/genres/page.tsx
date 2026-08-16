"use client";
import Link from "next/link";
import { ArrowLeft, Tags } from "lucide-react";
import api from "@/lib/api";
import { useEffect, useState } from "react";

export default function GenresPage() {
  const [animeList, setAnimeList] = useState<any[]>([]);
  const [genres, setGenres] = useState<string[]>([]);

  useEffect(() => {
    const fetchGenres = async () => {
      try {
        const { data } = await api.get("/anime?limit=200");
        const list = data.animeList || [];
        setAnimeList(list);
        const all = new Set<string>();
        list.forEach((a: any) => (a.genres || []).forEach((g: string) => all.add(g)));
        setGenres([...all].sort());
      } catch (e) {
        console.error(e);
      }
    };
    fetchGenres();
  }, []);

  return (
    <div className="min-h-screen pt-28 pb-20 px-4 md:px-12 max-w-[1400px] mx-auto flex flex-col gap-10">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl md:text-4xl font-black tracking-tighter text-white uppercase flex items-center gap-4">
          <Tags className="text-[#00cc4c]" size={36} /> Explore Genres
        </h1>
        <Link href="/" className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors">
          <ArrowLeft size={18} /> Back Home
        </Link>
      </div>

      {genres.length === 0 ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-5">
          {["Action", "Fantasy", "Martial Arts", "Adventure", "Cultivation", "Romance", "Comedy", "Supernatural", "Historical", "Mystery"].map((cat) => (
            <Link
              key={cat}
              href={`/donghua?genre=${encodeURIComponent(cat)}`}
              className="group bg-[#1d1e20] border border-white/10 rounded-xl p-8 flex flex-col items-center justify-center gap-4 hover:border-[#00cc4c] transition-all cursor-pointer transform hover:scale-105"
            >
              <div className="w-12 h-12 bg-white/5 rounded-full flex items-center justify-center group-hover:bg-[#00cc4c] transition-colors">
                <span className="text-xl font-black group-hover:text-black">{cat.charAt(0)}</span>
              </div>
              <h3 className="font-bold uppercase tracking-widest text-sm">{cat}</h3>
            </Link>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5">
          {genres.map((cat) => {
            const count = animeList.filter((a) => (a.genres || []).includes(cat)).length;
            return (
              <Link
                key={cat}
                href={`/donghua?genre=${encodeURIComponent(cat)}`}
                className="group bg-[#1d1e20] border border-white/10 rounded-xl p-8 flex flex-col items-center justify-center gap-4 hover:border-[#00cc4c] transition-all cursor-pointer transform hover:scale-105"
              >
                <div className="w-12 h-12 bg-white/5 rounded-full flex items-center justify-center group-hover:bg-[#00cc4c] transition-colors">
                  <span className="text-xl font-black group-hover:text-black">{cat.charAt(0)}</span>
                </div>
                <h3 className="font-bold uppercase tracking-widest text-sm text-center">{cat}</h3>
                <span className="text-[10px] text-gray-500 font-bold">{count} titles</span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
