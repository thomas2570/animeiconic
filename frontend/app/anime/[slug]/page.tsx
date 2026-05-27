"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Play, Star, Plus, Share2, Info, CheckCircle2, Bookmark, Check } from "lucide-react";
import api from "@/lib/api";
import { cn } from "@/lib/utils";

import CommentSection from "@/components/CommentSection";

export default function AnimeDetail() {
  const { slug } = useParams();
  const [anime, setAnime] = useState<any>(null);
  const [episodes, setEpisodes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const { data: animeData } = await api.get(`/anime/${slug}`);
        setAnime(animeData);
        const { data: epData } = await api.get(`/episodes/${animeData._id}`);
        setEpisodes(epData);
        // Check if already bookmarked
        const stored: any[] = JSON.parse(localStorage.getItem("bookmarks") || "[]");
        setIsBookmarked(stored.some(b => b._id === animeData._id));
      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        setLoading(false);
      }
    };
    if (slug) fetchData();
  }, [slug]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2500);
  };

  const toggleBookmark = () => {
    if (!anime) return;
    const stored: any[] = JSON.parse(localStorage.getItem("bookmarks") || "[]");
    if (isBookmarked) {
      const updated = stored.filter(b => b._id !== anime._id);
      localStorage.setItem("bookmarks", JSON.stringify(updated));
      setIsBookmarked(false);
      showToast(`Removed "${anime.title}" from bookmarks`);
    } else {
      const updated = [...stored, anime];
      localStorage.setItem("bookmarks", JSON.stringify(updated));
      setIsBookmarked(true);
      showToast(`Added "${anime.title}" to bookmarks ✅`);
    }
  };

  if (loading) return (
    <div className="flex flex-col gap-10 animate-pulse">
      <div className="h-[60vh] bg-white/5 w-full" />
      <div className="max-w-7xl mx-auto w-full px-4 md:px-12 grid grid-cols-1 md:grid-cols-3 gap-10">
        <div className="h-[400px] bg-white/5 rounded-xl" />
        <div className="md:col-span-2 space-y-4">
          <div className="h-10 bg-white/5 w-1/2 rounded" />
          <div className="h-20 bg-white/5 w-full rounded" />
        </div>
      </div>
    </div>
  );

  if (!anime) return <div className="text-center py-20">Anime not found</div>;

  return (
    <div className="flex flex-col pb-20">
      {/* Toast */}
      {toastMsg && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#1a1a1a] border border-white/20 text-white text-sm font-bold px-6 py-3 rounded-full shadow-2xl flex items-center gap-2">
          <Check size={16} className="text-green-400" /> {toastMsg}
        </div>
      )}
      {/* Backdrop Section */}
      <div className="relative h-[60vh] w-full overflow-hidden">
        <div className="absolute inset-0">
          <Image
            src={anime.banner || anime.poster || "https://images.unsplash.com/photo-1578632738981-4330c00ce522?auto=format&fit=crop&q=80&w=2070"}
            alt={anime.title}
            fill
            className="object-cover brightness-[0.3]"
            unoptimized
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-transparent" />
        </div>
      </div>

      {/* Content Section */}
      <div className="relative -mt-60 max-w-7xl mx-auto w-full px-4 md:px-12 grid grid-cols-1 md:grid-cols-4 lg:grid-cols-5 gap-10">
        {/* Left Side: Poster & Info */}
        <div className="flex flex-col gap-6">
          <div className="aspect-[2/3] relative rounded-xl overflow-hidden shadow-2xl border border-white/10 ring-1 ring-white/5">
            <Image
              src={anime.poster || "https://images.unsplash.com/photo-1541562232579-512a21360020?q=80&w=1287&auto=format&fit=crop"}
              alt={anime.title}
              fill
              className="object-cover"
              unoptimized
            />
          </div>
          
          {/* Metadata Grid */}
          <div className="bg-[#0f0f0f] border border-white/5 rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-white/5">
              <h3 className="text-xs font-black uppercase tracking-widest text-gray-500">Information</h3>
            </div>
            <div className="p-5 space-y-5">
              {[
                { label: "Status", value: anime.status, color: anime.status === 'Ongoing' ? 'text-green-500' : 'text-blue-500' },
                { label: "Release", value: anime.releaseYear || "2024" },
                { label: "Studio", value: anime.studio || "Unknown" },
                { label: "Rating", value: anime.rating || "8.5", icon: <Star size={10} className="fill-yellow-500 text-yellow-500" /> },
                { label: "Episodes", value: episodes.length },
                { label: "Type", value: "ONA" },
              ].map((item, idx) => (
                <div key={idx} className="flex flex-col gap-1">
                  <span className="text-[10px] font-black uppercase text-gray-600 tracking-tighter">{item.label}</span>
                  <div className={`flex items-center gap-1.5 font-bold text-sm ${item.color || 'text-white'}`}>
                    {item.icon} {item.value}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Side: Details & Episodes */}
        <div className="md:col-span-3 lg:col-span-4 flex flex-col gap-8">
          <div className="space-y-4">
            <h1 className="text-4xl md:text-6xl font-black tracking-tighter text-white">
              {anime.title.toUpperCase()}
            </h1>
            <div className="flex flex-wrap gap-2">
              {anime.genres?.map((g: string) => (
                <span key={g} className="bg-white/10 hover:bg-red-600 transition-colors cursor-pointer border border-white/5 px-4 py-1 rounded-full text-xs font-bold">
                  {g}
                </span>
              ))}
            </div>
            <p className="text-gray-300 text-lg leading-relaxed max-w-4xl">
              {anime.description || "The story revolves around a young cultivator seeking revenge and ultimate power in a world of complex martial arts and mystical beasts."}
            </p>
            
            <div className="flex flex-wrap items-center gap-4 pt-6">
              <Link
                href={`/watch/${episodes[0]?._id || '#'}`}
                className="bg-red-600 hover:bg-red-700 text-white px-12 py-5 rounded-2xl font-black flex items-center gap-3 transition-all transform hover:scale-105 shadow-2xl shadow-red-600/40 uppercase tracking-widest"
              >
                <Play className="fill-white" size={24} /> Watch Episode 1
              </Link>
              <button
                onClick={toggleBookmark}
                className={cn(
                  "p-5 rounded-2xl transition-all border font-black flex items-center gap-3 text-xs uppercase tracking-widest",
                  isBookmarked
                    ? "bg-red-600 border-red-600 text-white shadow-xl shadow-red-600/20"
                    : "bg-white/5 hover:bg-white/10 text-white border-white/10"
                )}
              >
                {isBookmarked ? <Check size={20} /> : <Plus size={20} />}
                {isBookmarked ? "Bookmarked" : "Add to List"}
              </button>
              <button className="bg-white/5 hover:bg-white/10 text-white p-5 rounded-2xl transition-all border border-white/10">
                <Share2 size={24} />
              </button>
            </div>
          </div>

          <div className="mt-8">
            <div className="flex items-center justify-between mb-6 border-b border-white/10 pb-4">
              <h2 className="text-2xl font-bold flex items-center gap-2">
                <Info className="text-red-600" /> Episodes
              </h2>
              <span className="text-gray-400 text-sm font-medium">{episodes.length} Total</span>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {episodes.map((ep) => (
                <Link
                  key={ep._id}
                  href={`/watch/${ep._id}`}
                  className="group bg-[#0f0f0f] border border-white/10 rounded-xl overflow-hidden hover:border-red-600 transition-colors"
                >
                  <div className="aspect-video relative overflow-hidden">
                    <Image
                      src={ep.thumbnail || ep.thumbnailUrl || anime.poster || "https://images.unsplash.com/photo-1578632738981-4330c00ce522?auto=format&fit=crop&q=80&w=600"}
                      alt={ep.title}
                      fill
                      className="object-cover group-hover:scale-110 transition-transform duration-500"
                      unoptimized
                    />
                    <div className="absolute inset-0 bg-black/40 group-hover:bg-black/0 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                      <Play className="fill-white text-white" size={32} />
                    </div>
                    <div className="absolute bottom-2 right-2 bg-black/80 px-2 py-0.5 rounded text-[10px] font-bold">
                      {ep.duration || "24:00"}
                    </div>
                  </div>
                  <div className="p-4 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-red-500 text-xs font-bold">EPISODE {ep.episodeNumber}</span>
                      <CheckCircle2 size={14} className="text-gray-500" />
                    </div>
                    <h3 className="font-bold text-sm truncate">{ep.title || `Episode ${ep.episodeNumber}`}</h3>
                  </div>
                </Link>
              ))}
            </div>
            
            {episodes.length === 0 && (
              <div className="text-center py-10 bg-white/5 rounded-xl border border-dashed border-white/10">
                <p className="text-gray-500 italic">No episodes available yet.</p>
              </div>
            )}
          </div>

          {/* Comment Section */}
          <CommentSection animeId={anime._id} />
        </div>
      </div>
    </div>
  );
}
