"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams } from "next/navigation";
import {
  Play,
  SkipForward,
  SkipBack,
  List,
  Share2,
  Heart,
  AlertTriangle,
  Star,
  Zap,
  Tv,
  Film,
  Search,
  ArrowUpDown,
  Maximize2,
  Minimize2,
} from "lucide-react";
import api from "@/lib/api";
import { cn } from "@/lib/utils";

import CommentSection from "@/components/CommentSection";
import ShareModal, { triggerSmartShare } from "@/components/ShareModal";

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
      hls = new Hls({
        capLevelToPlayerSize: false,
      });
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
      playsInline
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
  const [epSearch, setEpSearch] = useState("");
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");
  const [shareOpen, setShareOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const playerContainerRef = useRef<HTMLDivElement>(null);
  const activeEpRef = useRef<HTMLAnchorElement>(null);
  const episodeListRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const { data: epData } = await api.get(`/episodes/single/${id}`);
        setEpisode(epData);

        const { data: animeData } = await api.get(`/anime/id/${epData.animeId}`);
        setAnime(animeData);

        const { data: epList } = await api.get(`/episodes/${epData.animeId}`);
        setAllEpisodes(epList || []);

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

  // Reset to the default video server whenever a new episode loads
  useEffect(() => {
    setActiveSource(0);
  }, [episode?._id]);

  // Auto-lock landscape orientation on mobile when entering fullscreen (even if phone Auto-Rotate is OFF)
  useEffect(() => {
    const handleFullscreenChange = async () => {
      const fsEl = document.fullscreenElement || (document as any).webkitFullscreenElement;
      const active = Boolean(fsEl);
      setIsFullscreen(active);
      try {
        const orientation = screen.orientation as any;
        if (active && orientation?.lock) {
          await orientation.lock("landscape");
        } else if (!active && orientation?.unlock) {
          orientation.unlock();
        }
      } catch {
        // Browsers like iOS Safari or desktop may reject orientation.lock — ignore safely
      }
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", handleFullscreenChange);
    };
  }, []);

  const toggleFullscreenRotate = async () => {
    const el = playerContainerRef.current as any;
    if (!el) return;
    const fsEl = document.fullscreenElement || (document as any).webkitFullscreenElement;

    try {
      if (!fsEl) {
        if (el.requestFullscreen) await el.requestFullscreen();
        else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
        try {
          await (screen.orientation as any)?.lock?.("landscape");
        } catch {
          // ignore if unsupported
        }
      } else {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if ((document as any).webkitExitFullscreen) await (document as any).webkitExitFullscreen();
        try {
          (screen.orientation as any)?.unlock?.();
        } catch {
          // ignore
        }
      }
    } catch {
      // ignore fullscreen errors
    }
  };

  // When episode changes, make sure page window is at top so video is front and center
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [id]);

  // Scroll ONLY the internal episode sidebar container div, NEVER scroll the browser window!
  useEffect(() => {
    if (!loading && activeEpRef.current && episodeListRef.current) {
      const timer = setTimeout(() => {
        const container = episodeListRef.current;
        const activeEl = activeEpRef.current;
        if (container && activeEl) {
          const topPos = activeEl.offsetTop - container.offsetTop;
          container.scrollTo({
            top: Math.max(0, topPos - container.clientHeight / 2 + activeEl.clientHeight / 2),
            behavior: "smooth",
          });
        }
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [id, loading, allEpisodes.length, sortOrder]);

  // Build the list of video servers (multi-source support)
  const sources = useMemo<any[]>(() => {
    if (!episode) return [];

    // Helper to fix dailymotion IDs
    const fixDailymotionId = (v: string) => {
      if (/^https?:\/\//i.test(v)) {
        const match = v.match(/(?:dailymotion\.com\/(?:video|embed\/video)\/|dai\.ly\/|video=)([a-zA-Z0-9]+)/i);
        if (match && match[1]) return match[1];
      }
      return v;
    };

    let list: any[] = [];
    if (Array.isArray(episode.sources) && episode.sources.length > 0) {
      list = episode.sources.map((src: any) => {
        if (src.type === "dailymotion" || /dailymotion\.com/i.test(src.videoId) || /dai\.ly/i.test(src.videoId)) {
          return {
            ...src,
            type: "dailymotion",
            videoId: fixDailymotionId(src.videoId),
          };
        }
        return src;
      });
    } else if (episode.videoId) {
      const v = episode.videoId;
      const type = v.startsWith("<") || v.includes("iframe")
        ? "iframe"
        : /dailymotion\.com/i.test(v) || /dai\.ly/i.test(v) || !/^https?:\/\//i.test(v)
          ? "dailymotion"
          : "video";

      const videoId = type === "dailymotion" ? fixDailymotionId(v) : v;

      list = [
        {
          label: type === "dailymotion" ? "Dailymotion" : type === "iframe" ? "Embed" : "Direct",
          type,
          videoId,
        },
      ];
    } else {
      return [];
    }

    // Server priority ordering:
    // 1. Dailymotion first preference (Rank 0)
    // 2. English servers (ENG GANJING, ENG 4KVIP, etc.) (Rank 1)
    // 3. Other servers (4K HLS, Indo, etc.) (Rank 2)
    const getPriority = (item: any) => {
      const label = (item.label || "").toLowerCase();
      const isDm = item.type === "dailymotion" || /dailymotion/i.test(label);
      const isEng = /\b(eng|english)\b|eng\s*ganjing|eng\s*rumble|eng\s*4k/i.test(label);
      if (isDm) return 0; // Rank 0: Dailymotion is ALWAYS top priority
      if (isEng) return 1; // Rank 1: English
      return 2;            // Rank 2: Others (4K HLS, Indo, etc.)
    };

    return [...list].sort((a, b) => getPriority(a) - getPriority(b));
  }, [episode]);

  // Sorted and filtered episodes for the sidebar
  const sortedEps = useMemo(() => {
    let list = [...allEpisodes];
    if (sortOrder === "desc") {
      list.sort((a, b) => b.episodeNumber - a.episodeNumber);
    } else {
      list.sort((a, b) => a.episodeNumber - b.episodeNumber);
    }
    if (epSearch.trim()) {
      const q = epSearch.toLowerCase().trim();
      list = list.filter((ep) =>
        ep.episodeNumber?.toString().includes(q) ||
        (ep.title && ep.title.toLowerCase().includes(q))
      );
    }
    return list;
  }, [allEpisodes, sortOrder, epSearch]);

  const nextEpisode = useMemo(() => {
    const list = [...allEpisodes].sort((a, b) => a.episodeNumber - b.episodeNumber);
    return list.find((e) => e.episodeNumber === episode?.episodeNumber + 1);
  }, [allEpisodes, episode?.episodeNumber]);

  const prevEpisode = useMemo(() => {
    const list = [...allEpisodes].sort((a, b) => a.episodeNumber - b.episodeNumber);
    return list.find((e) => e.episodeNumber === episode?.episodeNumber - 1);
  }, [allEpisodes, episode?.episodeNumber]);

  if (loading) {
    return (
      <div className="h-screen bg-black flex items-center justify-center text-white pt-20">
        <div className="flex flex-col items-center gap-2.5">
          <div className="w-8 h-8 border-3 border-[#00cc4c]/30 border-t-[#00cc4c] rounded-full animate-spin" />
          <p className="text-xs text-gray-400 font-semibold tracking-wide">Loading Donghua Player...</p>
        </div>
      </div>
    );
  }

  if (!episode || !anime) {
    return <div className="text-center py-20 text-white text-sm">Episode not found</div>;
  }

  // Index of the "Dailymotion World" server (second Dailymotion source)
  const dwIndex = sources.findIndex((s) => /dailymotion world/i.test(s.label || ""));
  const hasDailymotionWorld = dwIndex !== -1;

  return (
    <div className="flex flex-col lg:flex-row items-start gap-4 sm:gap-6 p-2.5 sm:p-4 md:p-6 lg:p-8 max-w-[1920px] mx-auto min-h-screen">
      {/* ── Main Player Section (Left Column) ─────────────────────────────────── */}
      <div className="flex-1 w-full min-w-0 flex flex-col gap-3 sm:gap-4">
        {/* Video Player Box */}
        <div
          ref={playerContainerRef}
          className="aspect-video w-full bg-black rounded-xl overflow-hidden border border-white/10 shadow-2xl relative group"
        >
          {sources.length === 0 ? (
            <div className="w-full h-full flex flex-col items-center justify-center text-center p-4 sm:p-6 bg-gradient-to-b from-[#18191c] to-[#0d0e10]">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mb-2">
                <AlertTriangle size={20} className="text-amber-400" />
              </div>
              <h3 className="text-white font-bold text-sm sm:text-base mb-1">Stream Temporarily Unavailable</h3>
              <p className="text-gray-400 text-xs max-w-md leading-relaxed">
                The original video host for this episode is currently offline. Alternate servers are being searched.
              </p>
              {nextEpisode && (
                <Link
                  href={`/watch/${nextEpisode._id}`}
                  className="mt-3 px-3 py-1.5 rounded-lg bg-[#00cc4c] text-black text-xs font-black uppercase tracking-wider hover:bg-[#00b040] transition-colors"
                >
                  Watch Next: EP {nextEpisode.episodeNumber} →
                </Link>
              )}
            </div>
          ) : (
            <>
              {/* Exit Fullscreen pill: ONLY visible while inside fullscreen (never overlaps Settings in normal view) */}
              {isFullscreen && (
                <button
                  type="button"
                  onClick={toggleFullscreenRotate}
                  title="Exit Fullscreen"
                  aria-label="Exit Fullscreen"
                  className="absolute top-2 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-full bg-black/80 hover:bg-red-600 text-white border border-white/25 backdrop-blur-md transition-all flex items-center gap-1.5 text-[11px] font-bold uppercase cursor-pointer shadow-lg"
                >
                  <Minimize2 size={13} />
                  <span>Exit Fullscreen</span>
                </button>
              )}

              {/* In-player top-left Server tabs: Compact, sleek, touch-friendly, doesn't block video */}
              {sources.length > 1 && (
                <div className="absolute top-2 left-2 z-20 flex flex-wrap items-center gap-1.5 pointer-events-auto">
                  {sources.map((s, i) => {
                    const label = s.label || `Server ${i + 1}`;
                    const isDw = /dailymotion world/i.test(label);
                    const isHls = /4k|hls/i.test(label);
                    const isRumble = /rumble/i.test(label);
                    const isSelected = i === activeSource;

                    return (
                      <button
                        key={i}
                        onClick={() => setActiveSource(i)}
                        className={cn(
                          "px-2.5 py-1 rounded-md text-[10px] sm:text-[11px] font-bold uppercase tracking-wider border transition-all flex items-center gap-1 backdrop-blur-md cursor-pointer",
                          isSelected
                            ? "bg-[#00cc4c] text-black border-[#00cc4c] shadow-md shadow-[#00cc4c]/40 font-black scale-[1.02]"
                            : isDw
                              ? "bg-amber-500/80 text-black border-amber-400 hover:bg-amber-400"
                              : isHls
                                ? "bg-purple-900/80 text-purple-200 border-purple-500/50 hover:bg-purple-800"
                                : isRumble
                                  ? "bg-emerald-900/80 text-emerald-200 border-emerald-500/50 hover:bg-emerald-800"
                                  : "bg-black/80 text-gray-200 border-white/20 hover:bg-white/20"
                        )}
                      >
                        {isHls && (
                          <Zap
                            size={10}
                            className={isSelected ? "fill-black text-black" : "fill-purple-300 text-purple-300"}
                          />
                        )}
                        {isRumble && <Tv size={10} />}
                        {isDw && <Star size={10} className="fill-black" />}
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {(() => {
                const src = sources[Math.min(activeSource, sources.length - 1)];

                if (src.type === "dailymotion") {
                  return (
                    <iframe
                      key={src.videoId}
                      src={`https://geo.dailymotion.com/player/x8lr5.html?video=${src.videoId}`}
                      className="w-full h-full"
                      allowFullScreen
                      allow="autoplay; fullscreen *; picture-in-picture; web-share"
                      referrerPolicy="origin-when-cross-origin"
                    />
                  );
                }

                if (src.type === "iframe") {
                  if (src.videoId.startsWith("<")) {
                    const safeHtml = /allowfullscreen/i.test(src.videoId)
                      ? src.videoId
                      : src.videoId.replace(/<iframe/i, '<iframe allowfullscreen allow="autoplay; fullscreen *; picture-in-picture"');
                    return (
                      <div
                        key={src.videoId}
                        className="w-full h-full"
                        dangerouslySetInnerHTML={{ __html: safeHtml }}
                      />
                    );
                  }
                  return (
                    <iframe
                      key={src.videoId}
                      src={src.videoId}
                      className="w-full h-full"
                      allowFullScreen
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen *"
                      referrerPolicy="origin-when-cross-origin"
                    />
                  );
                }

                // type === "video" (direct MP4 / HLS m3u8)
                if (/\.m3u8($|\?)/i.test(src.videoId)) {
                  return <HlsVideo key={src.videoId} src={src.videoId} poster={episode.thumbnail || anime.poster} />;
                }

                return (
                  <video
                    key={src.videoId}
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

        {/* Title & Navigation row */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h1 className="text-base sm:text-lg md:text-xl font-bold text-white leading-tight">
              <Link href={`/anime/${anime.slug}`} className="hover:text-[#00cc4c] transition-colors">
                {anime.title}
              </Link>
              <span className="text-[#ffd175] ml-1.5 font-black">| EP {episode.episodeNumber}</span>
            </h1>

            {/* Fullscreen Rotate + Prev / Next buttons */}
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                onClick={toggleFullscreenRotate}
                title={isFullscreen ? "Exit Fullscreen" : "Fullscreen & Rotate"}
                aria-label={isFullscreen ? "Exit Fullscreen" : "Fullscreen & Rotate"}
                className="px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-white font-bold text-xs flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
              >
                {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                <span>{isFullscreen ? "Exit" : "Fullscreen"}</span>
              </button>
              <Link
                href={prevEpisode ? `/watch/${prevEpisode._id}` : "#"}
                className={cn(
                  "p-2 sm:p-2.5 rounded-lg bg-white/5 border border-white/10 transition-colors flex items-center justify-center",
                  !prevEpisode ? "opacity-50 cursor-not-allowed" : "hover:bg-white/10 active:scale-95"
                )}
                title={`Previous: EP ${prevEpisode?.episodeNumber || "—"}`}
              >
                <SkipBack size={15} />
              </Link>
              <Link
                href={nextEpisode ? `/watch/${nextEpisode._id}` : "#"}
                className={cn(
                  "px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg bg-[#00cc4c] border border-[#00cc4c] text-black font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-all active:scale-95",
                  !nextEpisode ? "opacity-50 cursor-not-allowed" : "hover:bg-[#00a63e]"
                )}
                title={nextEpisode ? `Next: EP ${nextEpisode.episodeNumber}` : "Last episode"}
              >
                <span>Next</span>
                <SkipForward size={15} />
              </Link>
            </div>
          </div>

          {/* Action Row */}
          <div className="flex items-center gap-4 sm:gap-6 py-2 border-y border-white/10 text-xs sm:text-sm">
            <button className="flex items-center gap-1.5 font-bold text-gray-400 hover:text-[#00cc4c] transition-colors cursor-pointer">
              <Heart size={15} /> Favorites
            </button>
            <button
              onClick={() =>
                triggerSmartShare(
                  {
                    title: `${anime.title} Episode ${episode.episodeNumber}`,
                    text: `Watch ${anime.title} Episode ${episode.episodeNumber} online free on Anime Iconic!`,
                    url: window.location.href,
                  },
                  () => setShareOpen(true)
                )
              }
              className="flex items-center gap-1.5 font-bold text-gray-400 hover:text-[#00cc4c] transition-colors cursor-pointer"
            >
              <Share2 size={15} /> Share
            </button>
          </div>

          {/* Anime Info Card */}
          <div className="bg-[#1d1e20] p-3 sm:p-4 rounded-xl border border-white/5 flex items-start gap-3">
            <div className="w-12 h-16 sm:w-14 sm:h-20 relative rounded-lg overflow-hidden flex-shrink-0 bg-black">
              <Image src={anime.poster || ""} alt={anime.title} fill className="object-cover" unoptimized />
            </div>
            <div className="flex flex-col gap-0.5">
              <h3 className="font-bold text-xs sm:text-sm text-white">{anime.title}</h3>
              <p className="text-[11px] sm:text-xs text-gray-400 line-clamp-2 leading-relaxed">{anime.description}</p>
            </div>
          </div>

          {/* Desktop Comment Section (under player on desktop) */}
          <div className="hidden lg:block">
            <CommentSection episodeId={episode._id} />
          </div>
        </div>
      </div>

      {/* ── Episode List Sidebar (Right Column with isolated internal scroll) ─── */}
      <aside className="w-full lg:w-[350px] xl:w-[400px] flex-shrink-0 flex flex-col gap-2.5 lg:sticky lg:top-24 bg-[#14151a] border border-white/10 rounded-2xl p-3 sm:p-4 shadow-2xl">
        {/* Sidebar Header */}
        <div className="flex items-center justify-between pb-2 border-b border-white/5">
          <div className="flex items-center gap-1.5">
            <div className="w-1 h-4 bg-[#00cc4c] rounded-full" />
            <List className="text-[#00cc4c]" size={16} />
            <h2 className="text-sm sm:text-base font-black uppercase tracking-tight text-white">Episodes</h2>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold text-gray-400 bg-white/5 px-2 py-0.5 rounded border border-white/10">
              {allEpisodes.length} total
            </span>
            <button
              onClick={() => {
                if (episodeListRef.current && activeEpRef.current) {
                  const container = episodeListRef.current;
                  const activeEl = activeEpRef.current;
                  const topPos = activeEl.offsetTop - container.offsetTop;
                  container.scrollTo({
                    top: Math.max(0, topPos - container.clientHeight / 2 + activeEl.clientHeight / 2),
                    behavior: "smooth",
                  });
                }
              }}
              title="Jump to current playing episode"
              className="text-[10px] font-black uppercase text-[#00cc4c] hover:underline cursor-pointer"
            >
              • Current
            </button>
          </div>
        </div>

        {/* Search & Sort Controls */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search episode #..."
              value={epSearch}
              onChange={(e) => setEpSearch(e.target.value)}
              className="w-full bg-[#1e2027] border border-white/10 rounded-lg pl-7 pr-6 py-1 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#00cc4c] transition-colors"
            />
            {epSearch && (
              <button
                onClick={() => setEpSearch("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white text-xs font-bold"
              >
                ✕
              </button>
            )}
          </div>
          <button
            onClick={() => setSortOrder((prev) => (prev === "desc" ? "asc" : "desc"))}
            title={
              sortOrder === "desc"
                ? "Showing Newest first. Click for Oldest first."
                : "Showing Oldest first. Click for Newest first."
            }
            className="flex items-center gap-1 bg-[#1e2027] border border-white/10 hover:border-white/20 px-2 py-1 rounded-lg text-[11px] font-bold text-gray-300 hover:text-white transition-colors cursor-pointer flex-shrink-0"
          >
            <ArrowUpDown size={11} className="text-[#00cc4c]" />
            <span>{sortOrder === "desc" ? "Newest" : "Oldest"}</span>
          </button>
        </div>

        {/* Scrollable Episodes List Container with Isolated Scroll */}
        <div
          ref={episodeListRef}
          className="flex flex-col gap-2 overflow-y-auto episodes-scroll pr-1 max-h-[360px] sm:max-h-[440px] lg:max-h-[calc(100vh-230px)] xl:max-h-[660px]"
          style={{ overscrollBehaviorY: "contain" }}
        >
          {sortedEps.length === 0 ? (
            <div className="text-center py-6 text-gray-500 text-xs">
              No episode found matching &quot;{epSearch}&quot;
            </div>
          ) : (
            sortedEps.map((ep) => {
              const isPlaying = ep._id === id;
              return (
                <Link
                  key={ep._id}
                  ref={isPlaying ? activeEpRef : null}
                  href={`/watch/${ep._id}`}
                  className={cn(
                    "flex gap-2.5 p-1.5 sm:p-2 rounded-xl border transition-all duration-200 group relative",
                    isPlaying
                      ? "bg-[#00cc4c]/15 border-[#00cc4c] shadow-[0_0_12px_rgba(0,204,76,0.2)] ring-1 ring-[#00cc4c]/40"
                      : "bg-[#191a21] border-white/5 hover:bg-[#20222b] hover:border-white/15"
                  )}
                >
                  <div className="w-24 sm:w-28 aspect-video relative rounded-lg overflow-hidden flex-shrink-0 shadow-md bg-black">
                    <Image
                      src={ep.thumbnail || anime.poster || ""}
                      alt={ep.title || `Episode ${ep.episodeNumber}`}
                      fill
                      className="object-cover group-hover:scale-108 transition-transform duration-300"
                      unoptimized
                    />
                    {isPlaying ? (
                      <div className="absolute inset-0 bg-[#00cc4c]/60 flex items-center justify-center">
                        <Play size={16} className="fill-black text-black animate-pulse" />
                      </div>
                    ) : (
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Play size={14} className="fill-white text-white" />
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col justify-center gap-0.5 overflow-hidden flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          "text-[9px] sm:text-[10px] font-black uppercase tracking-wider",
                          isPlaying ? "text-[#00cc4c]" : "text-gray-400"
                        )}
                      >
                        {isPlaying ? "Playing Now" : `Episode ${ep.episodeNumber}`}
                      </span>
                    </div>
                    <h4
                      className={cn(
                        "font-bold text-xs truncate transition-colors",
                        isPlaying ? "text-white" : "text-gray-300 group-hover:text-white"
                      )}
                    >
                      {ep.title || `${anime.title} - EP ${ep.episodeNumber}`}
                    </h4>
                    <div className="flex items-center gap-1.5 text-[9px] text-gray-500 font-bold">
                      {(ep.sources?.length || 1) > 1 ? (
                        <span className="text-[#ffd175]">{ep.sources.length} SERVERS</span>
                      ) : (
                        <span>{ep.sources?.[0]?.label || "Dailymotion"}</span>
                      )}
                      {(ep.sources || []).some((s: any) => /dailymotion world/i.test(s.label || "")) && (
                        <span className="px-1 py-0.1 rounded bg-amber-500/20 text-amber-300 border border-amber-400/30 flex items-center gap-0.5 text-[8px]">
                          <Star size={6} className="fill-amber-300" /> 2 servers
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              );
            })
          )}
        </div>
      </aside>

      {/* Mobile Comment Section (displayed at the very bottom after episode list) */}
      <div className="w-full lg:hidden">
        <CommentSection episodeId={episode._id} />
      </div>

      <ShareModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        title={`${anime.title} Episode ${episode.episodeNumber}`}
        text={`Watch ${anime.title} Episode ${episode.episodeNumber} online free on Anime Iconic!`}
        url={typeof window !== "undefined" ? window.location.href : ""}
      />
    </div>
  );
}
