"use client";
import Link from "next/link";
import { ArrowLeft, Tags } from "lucide-react";

export default function GenresSkel() {
  const categories = ["Action", "Cultivation", "Adventure", "Magic", "Martial Arts", "Demons", "History", "Fantasy", "School", "Romance"];

  return (
    <div className="min-h-screen pt-32 pb-20 px-4 md:px-12 max-w-7xl mx-auto flex flex-col gap-12">
      <div className="flex items-center justify-between">
        <h1 className="text-4xl font-black tracking-tighter text-white uppercase flex items-center gap-4">
          <Tags className="text-red-600" size={40} /> Explore Genres
        </h1>
        <Link href="/" className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors">
          <ArrowLeft size={20} /> Back Home
        </Link>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
        {categories.map((cat) => (
          <div 
            key={cat}
            className="group bg-[#0f0f0f] border border-white/10 rounded-2xl p-8 flex flex-col items-center justify-center gap-4 hover:border-red-600 transition-all cursor-pointer transform hover:scale-105"
          >
            <div className="w-12 h-12 bg-white/5 rounded-full flex items-center justify-center group-hover:bg-red-600 transition-colors">
              <span className="text-xl">{cat.charAt(0)}</span>
            </div>
            <h3 className="font-bold uppercase tracking-widest text-sm">{cat}</h3>
          </div>
        ))}
      </div>
      
      <div className="mt-12 text-center text-gray-500 font-bold uppercase tracking-tighter animate-pulse">
        Filtering logic coming in future maintenance update
      </div>
    </div>
  );
}
