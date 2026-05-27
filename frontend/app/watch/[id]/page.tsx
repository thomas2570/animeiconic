"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams } from "next/navigation";
import { Play, SkipForward, SkipBack, List, Info, Share2, Heart, Download } from "lucide-react";
import api from "@/lib/api";
import { cn } from "@/lib/utils";

import CommentSection from "@/components/CommentSection";

export default function WatchPage() {
  const { id } = useParams();
  const [episode, setEpisode] = useState<any>(null);
  const [anime, setAnime] = useState<any>(null);
  const [allEpisodes, setAllEpisodes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const { data: epData } = await api.get(`/episodes/single/${id}`);
        setEpisode(epData);
        
        const { data: animeData } = await api.get(`/anime/id/${epData.animeId}`);
        setAnime(animeData);
        
        const { data: epList } = await api.get(`/episodes/${epData.animeId}`);
        setAllEpisodes(epList);

        // Save to watch history in localStorage
        const historyItem = {
          episodeId: epData._id,
          animeId: epData.animeId,
          animeName: animeData.title,
          animeSlug: animeData.slug,
          title: epData.title,
          episodeNumber: epData.episodeNumber,
          thumbnail: epData.thumbnail || animeData.poster,
          watchedAt: new Date().toISOString(),
        };
        const existing = JSON.parse(localStorage.getItem("watch_history") || "[]");
        const filtered = existing.filter((h: any) => h.episodeId !== epData._id);
        const updated = [...filtered, historyItem].slice(-50); // keep last 50
        localStorage.setItem("watch_history", JSON.stringify(updated));
      } catch (error) {
        console.error("Error fetching watch data:", error);
      } finally {
        setLoading(false);
      }
    };
    if (id) fetchData();
  }, [id]);

  if (loading) return <div className="h-screen bg-black flex items-center justify-center text-white">Loading Viewer...</div>;
  if (!episode || !anime) return <div className="text-center py-20 text-white">Episode not found</div>;

  const nextEpisode = allEpisodes.find(e => e.episodeNumber === episode.episodeNumber + 1);
  const prevEpisode = allEpisodes.find(e => e.episodeNumber === episode.episodeNumber - 1);

  return (
    <div className="flex flex-col lg:flex-row gap-6 p-4 md:p-8 max-w-[1920px] mx-auto min-h-screen">
      {/* Main Player Section */}
      <div className="flex-1 flex flex-col gap-6">
        <div className="aspect-video w-full bg-black rounded-2xl overflow-hidden border border-white/10 shadow-2xl relative group">
          {episode.source === 'dailymotion' ? (
            <iframe
              src={`https://www.dailymotion.com/embed/video/${episode.videoId}?autoplay=1`}
              className="w-full h-full"
              allowFullScreen
              allow="autoplay"
            />
          ) : episode.videoId.includes('iframe') || episode.videoId.startsWith('<') ? (
            <div className="w-full h-full" dangerouslySetInnerHTML={{ __html: episode.videoId }} />
          ) : (
            <video
              src={episode.videoId}
              controls
              autoPlay
              className="w-full h-full"
              poster={episode.thumbnail || anime.poster}
            />
          )}
        </div>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <h1 className="text-2xl font-bold text-white">
              <Link href={`/anime/${anime.slug}`} className="hover:text-red-500 transition-colors">
                {anime.title}
              </Link>
              <span className="text-gray-500 ml-2">| Ep {episode.episodeNumber}: {episode.title || `Episode ${episode.episodeNumber}`}</span>
            </h1>
            
            <div className="flex items-center gap-2">
              <Link
                href={prevEpisode ? `/watch/${prevEpisode._id}` : "#"}
                className={cn(
                  "p-3 rounded-lg bg-white/5 border border-white/10 transition-colors",
                  !prevEpisode ? "opacity-50 cursor-not-allowed" : "hover:bg-white/10"
                )}
              >
                <SkipBack size={20} />
              </Link>
              <Link
                href={nextEpisode ? `/watch/${nextEpisode._id}` : "#"}
                className={cn(
                  "p-3 rounded-lg bg-red-600 border border-red-600 transition-all transform hover:scale-105",
                  !nextEpisode ? "opacity-50 cursor-not-allowed" : "hover:bg-red-700"
                )}
              >
                <div className="flex items-center gap-2 font-bold px-2">
                  Next <SkipForward size={20} />
                </div>
              </Link>
            </div>
          </div>

          <div className="flex items-center gap-6 py-4 border-y border-white/10">
            <button className="flex items-center gap-2 text-sm font-bold text-gray-400 hover:text-white transition-colors">
              <Heart size={20} /> Add to Favorites
            </button>
            <button className="flex items-center gap-2 text-sm font-bold text-gray-400 hover:text-white transition-colors">
              <Share2 size={20} /> Share
            </button>
            <button className="flex items-center gap-2 text-sm font-bold text-gray-400 hover:text-white transition-colors">
              <Download size={20} /> Download
            </button>
          </div>

          <div className="bg-[#0f0f0f] p-6 rounded-2xl border border-white/10 flex items-start gap-4">
            <div className="w-16 h-20 relative rounded-lg overflow-hidden flex-shrink-0">
              <Image src={anime.poster || "https://images.unsplash.com/photo-1541562232579-512a21360020?q=80&w=200"} alt={anime.title} fill className="object-cover" unoptimized />
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="font-bold">{anime.title}</h3>
              <p className="text-sm text-gray-400 line-clamp-2 leading-relaxed">
                {anime.description}
              </p>
            </div>
          </div>

          <CommentSection episodeId={episode._id} />
        </div>
      </div>

      {/* Up Next / Sidebar Section */}
      <div className="w-full lg:w-[400px] flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <List className="text-red-600" size={24} /> Recommended
          </h2>
          <span className="text-xs text-gray-500 font-medium">AUTOPLAY ON</span>
        </div>

        <div className="flex flex-col gap-4">
          {allEpisodes.map((ep) => (
            <Link
              key={ep._id}
              href={`/watch/${ep._id}`}
              className={cn(
                "flex gap-4 p-2 rounded-xl border transition-all group",
                ep._id === id ? "bg-red-600/10 border-red-600/50 ring-1 ring-red-600/20" : "bg-white/5 border-white/5 hover:bg-white/10 border-transparent"
              )}
            >
              <div className="w-40 aspect-video relative rounded-lg overflow-hidden flex-shrink-0 shadow-lg">
                <Image
                  src={ep.thumbnail || anime.poster || "https://images.unsplash.com/photo-1578632738981-4330c00ce522?auto=format&fit=crop&q=80&w=400"}
                  alt={ep.title}
                  fill
                  className="object-cover group-hover:scale-110 transition-transform duration-500"
                  unoptimized
                />
                {ep._id === id && (
                  <div className="absolute inset-0 bg-red-600/60 flex items-center justify-center">
                    <div className="flex gap-1 items-end h-4">
                      <div className="w-1 bg-white animate-bounce-short" />
                      <div className="w-1 bg-white animate-bounce-medium" />
                      <div className="w-1 bg-white animate-bounce-short" />
                    </div>
                  </div>
                )}
              </div>
              <div className="flex flex-col justify-center gap-1 overflow-hidden">
                <span className={cn("text-[10px] font-black uppercase", ep._id === id ? "text-red-500" : "text-gray-500")}>
                  {ep._id === id ? "Playing Now" : `Episode ${ep.episodeNumber}`}
                </span>
                <h4 className="font-bold text-sm truncate">{ep.title || `Episode ${ep.episodeNumber}`}</h4>
                <div className="flex items-center gap-2 text-[10px] text-gray-500 font-bold">
                  <span>{ep.duration || "24:00"}</span>
                  <span className="text-gray-700 underline cursor-pointer hover:text-gray-500">4K ULTRA</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
