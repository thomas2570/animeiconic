"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Play, Star, Plus, Share2, Info, CheckCircle2, Bookmark, Check } from "lucide-react";
import api from "@/lib/api";
import { cn } from "@/lib/utils";

import CommentSection from "@/components/CommentSection";
import ShareModal, { triggerSmartShare } from "@/components/ShareModal";

export default function AnimeDetail() {
  const { slug } = useParams();
  const [anime, setAnime] = useState<any>(null);
  const [episodes, setEpisodes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const { data: animeData } = await api.get(`/anime/${slug}`);
        setAnime(animeData);
        const { data: epData } = await api.get(`/episodes/${animeData._id}`);
        setEpisodes(epData || []);
        // Check if already bookmarked
        const stored: any[] = JSON.parse(localStorage.getItem("bookmarks") || "[]");
        setIsBookmarked(stored.some((b) => b._id === animeData._id));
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
      const updated = stored.filter((b) => b._id !== anime._id);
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

  if (loading) {
    return (
      <div className="flex flex-col gap-6 animate-pulse">
        <div className="h-[45vh] bg-white/5 w-full" />
        <div className="max-w-7xl mx-auto w-full px-4 md:px-8 grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="h-[280px] bg-white/5 rounded-xl" />
          <div className="md:col-span-3 space-y-3">
            <div className="h-8 bg-white/5 w-1/2 rounded" />
            <div className="h-16 bg-white/5 w-full rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (!anime) return <div className="text-center py-20 text-white text-sm">Anime not found</div>;

  return (
    <div className="flex flex-col pb-20">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-6 left-1/2 -translate-y-1/2 z-50 bg-[#1a1a1a] border border-white/20 text-white text-xs sm:text-sm font-bold px-4 py-2.5 rounded-full shadow-2xl flex items-center gap-2">
          <Check size={14} className="text-[#00cc4c]" /> {toastMsg}
        </div>
      )}

      {/* Backdrop Section */}
      <div className="relative h-[38vh] sm:h-[48vh] md:h-[58vh] w-full overflow-hidden">
        <div className="absolute inset-0">
          <Image
            src={anime.banner || anime.poster || "https://images.unsplash.com/photo-1578632738981-4330c00ce522?auto=format&fit=crop&q=80&w=2070"}
            alt={anime.title}
            fill
            className="object-cover brightness-[0.4]"
            unoptimized
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#111319] via-black/50 to-transparent" />
        </div>
      </div>

      {/* Content Section */}
      <div className="relative -mt-24 sm:-mt-36 md:-mt-52 max-w-7xl mx-auto w-full px-3 sm:px-6 md:px-10 grid grid-cols-1 md:grid-cols-4 lg:grid-cols-5 gap-6 sm:gap-8">
        {/* Left Side: Poster & Info Card */}
        <div className="flex flex-col gap-4 sm:gap-6">
          <div className="w-36 sm:w-48 md:w-full mx-auto md:mx-0 aspect-[2/3] relative rounded-xl overflow-hidden shadow-2xl border border-white/10 ring-1 ring-white/5 bg-[#1f2029]">
            <Image
              src={anime.poster || "https://images.unsplash.com/photo-1541562232579-512a21360020?q=80&w=1287&auto=format&fit=crop"}
              alt={anime.title}
              fill
              className="object-cover"
              unoptimized
            />
          </div>
          
          {/* Metadata Grid */}
          <div className="bg-[#16181f] border border-white/5 rounded-xl overflow-hidden">
            <div className="p-3.5 border-b border-white/5">
              <h3 className="text-[11px] font-black uppercase tracking-wider text-gray-400">Information</h3>
            </div>
            <div className="p-3.5 space-y-3">
              {[
                { label: "Status", value: anime.status, color: anime.status === "Ongoing" ? "text-[#00cc4c]" : "text-blue-400" },
                { label: "Release", value: anime.releaseYear || "2024" },
                { label: "Rating", value: anime.rating || "8.5", icon: <Star size={10} className="fill-amber-400 text-amber-400" /> },
                { label: "Episodes", value: episodes.length },
                { label: "Type", value: "Donghua (3D)" },
              ].map((item, idx) => (
                <div key={idx} className="flex flex-col gap-0.5">
                  <span className="text-[9px] font-bold uppercase text-gray-500 tracking-wider">{item.label}</span>
                  <div className={`flex items-center gap-1 font-bold text-xs ${item.color || "text-white"}`}>
                    {item.icon} {item.value}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Side: Details & Episodes */}
        <div className="md:col-span-3 lg:col-span-4 flex flex-col gap-6 sm:gap-8">
          <div className="space-y-3">
            <h1 className="text-xl sm:text-3xl md:text-5xl font-black tracking-tight text-white uppercase leading-tight">
              {anime.title}
            </h1>

            {/* Genres */}
            <div className="flex flex-wrap gap-1.5">
              {anime.genres?.map((g: string) => (
                <span
                  key={g}
                  className="bg-white/5 hover:bg-[#00cc4c] hover:text-black transition-colors border border-white/10 px-2.5 py-0.5 rounded-full text-[10px] sm:text-xs font-bold"
                >
                  {g}
                </span>
              ))}
            </div>

            <p className="text-gray-300 text-xs sm:text-sm md:text-base leading-relaxed max-w-4xl font-normal">
              {anime.description || "The story revolves around a young cultivator seeking revenge and ultimate power in a world of complex martial arts and mystical beasts."}
            </p>
            
            {/* Action Buttons (touch-friendly and proportional) */}
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-2 sm:pt-4">
              <Link
                href={`/watch/${episodes[0]?._id || '#'}`}
                className="bg-[#00cc4c] hover:bg-[#00b040] text-black px-4 py-2 sm:px-6 sm:py-3 rounded-xl font-black flex items-center gap-2 transition-all transform hover:scale-105 active:scale-95 shadow-lg shadow-[#00cc4c]/20 uppercase tracking-wider text-xs sm:text-sm cursor-pointer"
              >
                <Play className="fill-black" size={16} /> Watch Episode 1
              </Link>
              <button
                onClick={toggleBookmark}
                className={cn(
                  "px-3.5 py-2 sm:px-5 sm:py-3 rounded-xl transition-all border font-bold flex items-center gap-1.5 text-xs sm:text-sm uppercase tracking-wider cursor-pointer active:scale-95",
                  isBookmarked
                    ? "bg-red-600 border-red-600 text-white shadow-lg shadow-red-600/20"
                    : "bg-white/5 hover:bg-white/10 text-white border-white/10"
                )}
              >
                {isBookmarked ? <Check size={16} /> : <Plus size={16} />}
                <span>{isBookmarked ? "Bookmarked" : "Add to List"}</span>
              </button>
              <button
                onClick={() =>
                  triggerSmartShare(
                    {
                      title: anime.title,
                      text: `Watch ${anime.title} online free on Anime Iconic!`,
                      url: window.location.href,
                    },
                    () => setShareOpen(true)
                  )
                }
                aria-label="Share"
                className="bg-white/5 hover:bg-white/10 text-white p-2.5 sm:p-3 rounded-xl transition-all border border-white/10 cursor-pointer active:scale-95"
              >
                <Share2 size={16} />
              </button>
            </div>
          </div>

          {/* Episodes List Grid */}
          <div className="mt-4 sm:mt-6">
            <div className="flex items-center justify-between mb-4 border-b border-white/10 pb-3">
              <h2 className="text-base sm:text-xl font-bold flex items-center gap-2 text-white">
                <Info className="text-[#00cc4c]" size={18} /> Episodes
              </h2>
              <span className="text-gray-400 text-xs font-semibold">{episodes.length} Total</span>
            </div>
            
            {/* 2 columns on phone, 3 on tablet, 4 on desktop */}
            <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
              {[...episodes].sort((a, b) => b.episodeNumber - a.episodeNumber).map((ep) => (
                <Link
                  key={ep._id}
                  href={`/watch/${ep._id}`}
                  className="group bg-[#16181f] border border-white/5 rounded-xl overflow-hidden hover:border-[#00cc4c]/50 transition-colors flex flex-col"
                >
                  <div className="aspect-video relative overflow-hidden bg-black">
                    <Image
                      src={ep.thumbnail || ep.thumbnailUrl || anime.poster || "https://images.unsplash.com/photo-1578632738981-4330c00ce522?auto=format&fit=crop&q=80&w=600"}
                      alt={ep.title || `Episode ${ep.episodeNumber}`}
                      fill
                      className="object-cover group-hover:scale-108 transition-transform duration-300"
                      unoptimized
                    />
                    <div className="absolute inset-0 bg-black/40 group-hover:bg-black/10 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                      <Play className="fill-white text-white" size={20} />
                    </div>
                    <div className="absolute bottom-1.5 right-1.5 bg-black/80 px-1.5 py-0.2 rounded text-[9px] font-bold">
                      {ep.duration || "20:00"}
                    </div>
                  </div>
                  <div className="p-2 sm:p-2.5 space-y-0.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[#00cc4c] text-[10px] sm:text-[11px] font-black uppercase">
                        EPISODE {ep.episodeNumber}
                      </span>
                      <CheckCircle2 size={12} className="text-gray-600" />
                    </div>
                    <h3 className="font-bold text-xs truncate text-gray-200 group-hover:text-white">
                      {ep.title || `Episode ${ep.episodeNumber}`}
                    </h3>
                  </div>
                </Link>
              ))}
            </div>
            
            {episodes.length === 0 && (
              <div className="text-center py-8 bg-white/5 rounded-xl border border-dashed border-white/10">
                <p className="text-gray-500 text-xs italic">No episodes available yet.</p>
              </div>
            )}
          </div>

          {/* Comment Section */}
          <CommentSection animeId={anime._id} />
        </div>
      </div>

      <ShareModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        title={anime.title}
        text={`Watch ${anime.title} (All Episodes) online free on Anime Iconic!`}
        url={typeof window !== "undefined" ? window.location.href : ""}
      />
    </div>
  );
}
