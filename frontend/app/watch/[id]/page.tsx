"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams } from "next/navigation";
import { Play, SkipForward, SkipBack, List, Share2, Heart } from "lucide-react";
import api from "@/lib/api";
import { cn } from "@/lib/utils";

import CommentSection from "@/components/CommentSection";

function HlsVideo({ src, poster }: { src: string; poster?: string }) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;

    let hls: any = null;
    let destroyed = false;

    // Only load hls.js when the browser cannot play HLS natively (i.e. non-Safari)
    if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = src;
      video.play().catch(() => {});
      return;
    }

    import("hls.js").then((mod) => {
      if (destroyed || !ref.current) return;
      const Hls = mod.default || mod;
      if (!Hls.isSupported()) {
        video.src = src; // last resort
        return;
      }
      hls = new Hls();
      hls.loadSource(src);
      hls.attachMedia(video);
      video.play().catch(() => {});
    });

    return () => {
      destroyed = true;
      if (hls) hls.destroy();
    };
  }, [src]);

  return (
    <video
      ref={ref}
      controls
      autoPlay
      className="w-full h-full"
      poster={poster}
    />
  );
}

export default function WatchPage() {
  const { id } = useParams();
  const [episode, setEpisode] = useState<any>(null);
  const [anime, setAnime] = useState<any>(null);
  const [allEpisodes, setAllEpisodes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeSource, setActiveSource] = useState(0);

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
        const updated = [...filtered, historyItem].slice(-50);
        localStorage.setItem("watch_history", JSON.stringify(updated));
      } catch (error) {
        console.error("Error fetching watch data:", error);
      } finally {
        setLoading(false);
      }
    };
    if (id) fetchData();
  }, [id]);

  // Reset to the first video server whenever a new episode loads
  useEffect(() => {
    setActiveSource(0);
  }, [episode?._id]);

  // Build the list of video servers (multi-source support)
  const sources = useMemo<any[]>(() => {
    if (!episode) return [];
    if (Array.isArray(episode.sources) && episode.sources.length > 0) return episode.sources;
    if (episode.videoId) {
      const v = episode.videoId;
      const type = v.startsWith("<") || v.includes("iframe")
        ? "iframe"
        : /^https?:\/\//i.test(v) ? "video" : "dailymotion";
      return [{
        label  : type === "dailymotion" ? "Dailymotion" : type === "iframe" ? "Embed" : "Direct",
        type,
        videoId: v,
      }];
    }
    return [];
  }, [episode]);

  if (loading) return <div className="h-screen bg-black flex items-center justify-center text-white pt-20">Loading Viewer...</div>;
  if (!episode || !anime) return <div className="text-center py-20 text-white">Episode not found</div>;

  const sortedEps = [...allEpisodes].sort((a, b) => a.episodeNumber - b.episodeNumber);
  const nextEpisode = sortedEps.find(e => e.episodeNumber === episode.episodeNumber + 1);
  const prevEpisode = sortedEps.find(e => e.episodeNumber === episode.episodeNumber - 1);

  return (
    <div className="flex flex-col lg:flex-row gap-6 p-4 md:p-8 max-w-[1920px] mx-auto min-h-screen pt-24">
      {/* Main Player Section */}
      <div className="flex-1 flex flex-col gap-6">
        <div className="aspect-video w-full bg-black rounded-xl overflow-hidden border border-white/10 shadow-2xl relative group">
          {sources.length === 0 ? (
            <div className="w-full h-full flex items-center justify-center text-gray-500 text-sm">
              No video source available
            </div>
          ) : (
            <>
              {/* Server tabs */}
              {sources.length > 1 && (
                <div className="absolute top-3 left-3 z-10 flex flex-wrap gap-2">
                  {sources.map((s, i) => (
                    <button
                      key={i}
                      onClick={() => setActiveSource(i)}
                      className={cn(
                        "px-3 py-1.5 rounded-md text-[10px] font-black uppercase tracking-widest border transition-all",
                        i === activeSource
                          ? "bg-[#00cc4c] text-black border-[#00cc4c]"
                          : "bg-black/70 text-gray-300 border-white/15 hover:bg-white/10"
                      )}
                    >
                      {s.label || `Server ${i + 1}`}
                    </button>
                  ))}
                </div>
              )}

              {(() => {
                const src = sources[Math.min(activeSource, sources.length - 1)];

                if (src.type === "dailymotion") {
                  return (
                    <iframe
                      src={`https://www.dailymotion.com/embed/video/${src.videoId}?autoplay=1`}
                      className="w-full h-full"
                      allowFullScreen
                      allow="autoplay"
                    />
                  );
                }

                if (src.type === "iframe") {
                  if (src.videoId.startsWith("<")) {
                    return (
                      <div className="w-full h-full" dangerouslySetInnerHTML={{ __html: src.videoId }} />
                    );
                  }
                  return (
                    <iframe
                      src={src.videoId}
                      className="w-full h-full"
                      allowFullScreen
                      allow="autoplay"
                    />
                  );
                }

                // type === "video" (direct MP4 / HLS m3u8)
                if (/\.m3u8($|\?)/i.test(src.videoId)) {
                  return <HlsVideo src={src.videoId} poster={episode.thumbnail || anime.poster} />;
                }

                return (
                  <video
                    src={src.videoId}
                    controls
                    autoPlay
                    className="w-full h-full"
                    poster={episode.thumbnail || anime.poster}
                  />
                );
              })()}
            </>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <h1 className="text-xl md:text-2xl font-bold text-white">
              <Link href={`/anime/${anime.slug}`} className="hover:text-[#00cc4c] transition-colors">
                {anime.title}
              </Link>
              <span className="text-[#ffd175] ml-2 font-black">| EP {episode.episodeNumber}</span>
            </h1>

            <div className="flex items-center gap-2">
              <Link
                href={prevEpisode ? `/watch/${prevEpisode._id}` : "#"}
                className={cn(
                  "p-3 rounded-lg bg-white/5 border border-white/10 transition-colors",
                  !prevEpisode ? "opacity-50 cursor-not-allowed" : "hover:bg-white/10"
                )}
                title={`Previous: EP ${prevEpisode?.episodeNumber || "—"}`}
              >
                <SkipBack size={20} />
              </Link>
              <Link
                href={nextEpisode ? `/watch/${nextEpisode._id}` : "#"}
                className={cn(
                  "p-3 rounded-lg bg-[#00cc4c] border border-[#00cc4c] transition-all transform hover:scale-105 text-black",
                  !nextEpisode ? "opacity-50 cursor-not-allowed" : "hover:bg-[#00a63e]"
                )}
                title={nextEpisode ? `Next: EP ${nextEpisode.episodeNumber}` : "Last episode"}
              >
                <div className="flex items-center gap-2 font-bold px-1">
                  Next <SkipForward size={20} />
                </div>
              </Link>
            </div>
          </div>

          <div className="flex items-center gap-6 py-3 border-y border-white/10">
            <button className="flex items-center gap-2 text-sm font-bold text-gray-400 hover:text-[#00cc4c] transition-colors">
              <Heart size={18} /> Favorites
            </button>
            <button
              onClick={() => {
                navigator.clipboard?.writeText(window.location.href);
              }}
              className="flex items-center gap-2 text-sm font-bold text-gray-400 hover:text-[#00cc4c] transition-colors"
            >
              <Share2 size={18} /> Share
            </button>
          </div>

          <div className="bg-[#1d1e20] p-5 rounded-xl border border-white/5 flex items-start gap-4">
            <div className="w-14 h-20 relative rounded-lg overflow-hidden flex-shrink-0">
              <Image src={anime.poster || ""} alt={anime.title} fill className="object-cover" unoptimized />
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

      {/* Episode List Sidebar */}
      <div className="w-full lg:w-[400px] flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-black flex items-center gap-2 uppercase tracking-tight">
            <List className="text-[#00cc4c]" size={22} /> Episodes
          </h2>
          <span className="text-xs text-gray-500 font-medium">{sortedEps.length} total</span>
        </div>

        <div className="flex flex-col gap-3">
          {sortedEps.map((ep) => (
            <Link
              key={ep._id}
              href={`/watch/${ep._id}`}
              className={cn(
                "flex gap-3 p-2 rounded-xl border transition-all group",
                ep._id === id ? "bg-[#00cc4c]/10 border-[#00cc4c]/50 ring-1 ring-[#00cc4c]/20" : "bg-white/5 border-white/5 hover:bg-white/10 border-transparent"
              )}
            >
              <div className="w-32 aspect-video relative rounded-md overflow-hidden flex-shrink-0 shadow-lg">
                <Image
                  src={ep.thumbnail || anime.poster || ""}
                  alt={ep.title}
                  fill
                  className="object-cover group-hover:scale-110 transition-transform duration-500"
                  unoptimized
                />
                {ep._id === id && (
                  <div className="absolute inset-0 bg-[#00cc4c]/50 flex items-center justify-center">
                    <Play size={20} className="fill-black text-black" />
                  </div>
                )}
              </div>
              <div className="flex flex-col justify-center gap-0.5 overflow-hidden">
                <span className={cn("text-[10px] font-black uppercase", ep._id === id ? "text-[#00cc4c]" : "text-gray-500")}>
                  {ep._id === id ? "Playing Now" : `Episode ${ep.episodeNumber}`}
                </span>
                <h4 className="font-bold text-sm truncate">{anime.title}</h4>
                <div className="flex items-center gap-1.5 text-[10px] text-gray-500 font-bold">
                  {(ep.sources?.length || 1) > 1
                    ? <span className="text-[#ffd175]">{ep.sources.length} SERVERS</span>
                    : <span>{ep.sources?.[0]?.label || "Dailymotion"}</span>}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
