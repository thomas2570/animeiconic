"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { Play, ChevronLeft, ChevronRight, Clock, Zap } from "lucide-react";
import api from "@/lib/api";

interface Episode {
  _id: string;
  title: string;
  episodeNumber: number;
  videoId: string;
  thumbnail: string;
  source: string;
  createdAt: string;
  animeId: string;
  embedUrl?: string;
}

interface AnimeInfo {
  _id: string;
  title: string;
  slug: string;
  poster: string;
}

interface SlideItem {
  episode: Episode;
  anime: AnimeInfo | null;
}

const SLIDE_INTERVAL = 5000; // auto-advance every 5s

export default function LatestEpisodesSlider() {
  const [slides, setSlides] = useState<SlideItem[]>([]);
  const [current, setCurrent] = useState(0);
  const [loading, setLoading] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const [animating, setAnimating] = useState<"left" | "right" | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // ── Fetch latest episodes + their anime info ─────────────────────────────
  useEffect(() => {
    const fetchLatest = async () => {
      try {
        // 1. Fetch all anime first (for slug + title lookup)
        const animeRes = await api.get("/anime?limit=100");
        const animeList: AnimeInfo[] = animeRes.data.animeList || [];

        // 2. Fetch all episodes for each anime, collect latest 8 total
        const allEpisodes: SlideItem[] = [];

        for (const anime of animeList) {
          try {
            const epRes = await api.get(`/episodes/${anime._id}`);
            const episodes: Episode[] = epRes.data || [];
            // Take the last 2 episodes of each anime (most recent)
            const latest = episodes.slice(-2).reverse();
            latest.forEach((ep) => {
              allEpisodes.push({ episode: ep, anime });
            });
          } catch {
            // ignore per-anime errors
          }
        }

        // Sort by createdAt desc, take top 8
        allEpisodes.sort(
          (a, b) =>
            new Date(b.episode.createdAt).getTime() -
            new Date(a.episode.createdAt).getTime()
        );

        setSlides(allEpisodes.slice(0, 8));
      } catch (err) {
        console.error("LatestEpisodesSlider: fetch error", err);
      } finally {
        setLoading(false);
      }
    };

    fetchLatest();
  }, []);

  // ── Auto-advance timer ───────────────────────────────────────────────────
  const startTimer = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      if (!isPaused) {
        goNext();
      }
    }, SLIDE_INTERVAL);
  }, [isPaused]); // eslint-disable-line

  useEffect(() => {
    if (slides.length > 1) startTimer();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [slides.length, isPaused, startTimer]);

  const goNext = useCallback(() => {
    setAnimating("right");
    setTimeout(() => {
      setCurrent((prev) => (prev + 1) % slides.length);
      setAnimating(null);
    }, 300);
  }, [slides.length]);

  const goPrev = useCallback(() => {
    setAnimating("left");
    setTimeout(() => {
      setCurrent((prev) => (prev - 1 + slides.length) % slides.length);
      setAnimating(null);
    }, 300);
  }, [slides.length]);

  const goTo = (idx: number) => {
    if (idx === current) return;
    setAnimating(idx > current ? "right" : "left");
    setTimeout(() => {
      setCurrent(idx);
      setAnimating(null);
    }, 300);
  };

  // ── Skeleton loader ──────────────────────────────────────────────────────
  if (loading) {
    return (
      <section className="px-4 md:px-12 max-w-7xl mx-auto w-full">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold border-l-4 border-red-600 pl-4 flex items-center gap-2">
            <Zap size={20} className="text-red-500" />
            Latest Episodes
          </h2>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-white/5 h-[320px] md:h-[380px] animate-pulse" />
      </section>
    );
  }

  // ── Empty state ──────────────────────────────────────────────────────────
  if (slides.length === 0) return null;

  const { episode, anime } = slides[current];
  const thumbnail =
    episode.thumbnail ||
    anime?.poster ||
    "https://images.unsplash.com/photo-1578632738981-4330c00ce522?auto=format&fit=crop&q=80&w=1200";

  let cleanVideoId = episode.videoId;
  if (cleanVideoId && /^https?:\/\//i.test(cleanVideoId)) {
    const match = cleanVideoId.match(/(?:dailymotion\.com\/(?:video|embed\/video)\/|dai\.ly\/)([a-zA-Z0-9]+)/i);
    if (match && match[1]) cleanVideoId = match[1];
  }

  const embedUrl = cleanVideoId
    ? `https://www.dailymotion.com/embed/video/${cleanVideoId}`
    : null;

  const watchUrl = anime?.slug
    ? `/anime/${anime.slug}`
    : "#";

  const timeAgo = (iso: string) => {
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  };

  return (
    <section className="px-4 md:px-12 max-w-7xl mx-auto w-full">
      {/* Section Header */}
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold border-l-4 border-red-600 pl-4 flex items-center gap-2">
          <Zap size={20} className="text-red-500 fill-red-500" />
          Latest Episodes
        </h2>
        <div className="flex items-center gap-3">
          {/* Dot indicators */}
          <div className="flex items-center gap-1.5">
            {slides.map((_, i) => (
              <button
                key={i}
                onClick={() => goTo(i)}
                aria-label={`Go to slide ${i + 1}`}
                className={`rounded-full transition-all duration-300 ${
                  i === current
                    ? "w-6 h-2 bg-red-600"
                    : "w-2 h-2 bg-white/25 hover:bg-white/50"
                }`}
              />
            ))}
          </div>
          {/* Arrow controls */}
          <button
            onClick={goPrev}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-red-600 flex items-center justify-center transition-all hover:scale-110"
            aria-label="Previous episode"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            onClick={goNext}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-red-600 flex items-center justify-center transition-all hover:scale-110"
            aria-label="Next episode"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      {/* Slide Card */}
      <div
        className="relative rounded-2xl overflow-hidden border border-white/10 shadow-2xl"
        style={{ minHeight: "320px" }}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        {/* Background thumbnail */}
        <div
          className={`absolute inset-0 transition-all duration-300 ${
            animating === "right"
              ? "opacity-0 translate-x-4"
              : animating === "left"
              ? "opacity-0 -translate-x-4"
              : "opacity-100 translate-x-0"
          }`}
        >
          <Image
            key={episode._id}
            src={thumbnail}
            alt={episode.title}
            fill
            className="object-cover brightness-[0.4]"
            sizes="(max-width: 768px) 100vw, 1200px"
            unoptimized
          />
          {/* Gradient overlays */}
          <div className="absolute inset-0 bg-gradient-to-r from-black via-black/60 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent" />
        </div>

        {/* Content */}
        <div
          className={`relative z-10 flex flex-col md:flex-row items-start md:items-end gap-6 p-6 md:p-10 h-full min-h-[320px] md:min-h-[380px] transition-all duration-300 ${
            animating ? "opacity-0 translate-y-2" : "opacity-100 translate-y-0"
          }`}
        >
          {/* Left: thumbnail preview card */}
          <div className="hidden md:block flex-shrink-0 w-44 h-64 relative rounded-xl overflow-hidden border-2 border-white/10 shadow-2xl">
            <Image
              src={thumbnail}
              alt={episode.title}
              fill
              className="object-cover"
              unoptimized
            />
            {/* Play overlay */}
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity group">
              <div className="w-14 h-14 rounded-full bg-red-600 flex items-center justify-center shadow-lg shadow-red-600/40 group-hover:scale-110 transition-transform">
                <Play size={24} className="fill-white text-white ml-1" />
              </div>
            </div>
            {/* Episode badge */}
            <div className="absolute bottom-2 left-2 bg-red-600 text-[10px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider">
              Ep {episode.episodeNumber}
            </div>
          </div>

          {/* Right: text content */}
          <div className="flex flex-col gap-3 flex-1">
            {/* NEW badge + timestamp */}
            <div className="flex items-center gap-3">
              <span className="bg-red-600 text-white text-[10px] font-black px-2.5 py-1 rounded-md uppercase tracking-widest animate-pulse">
                NEW
              </span>
              <span className="flex items-center gap-1 text-gray-400 text-xs">
                <Clock size={11} />
                {timeAgo(episode.createdAt)}
              </span>
              <span className="text-xs text-gray-500 bg-white/10 px-2 py-0.5 rounded-full capitalize">
                {episode.source}
              </span>
            </div>

            {/* Anime title */}
            <p className="text-red-500 font-bold text-sm uppercase tracking-widest">
              {anime?.title || "Unknown Anime"}
            </p>

            {/* Episode title */}
            <h3 className="text-2xl md:text-4xl font-black text-white tracking-tight leading-tight max-w-xl line-clamp-2">
              {episode.title}
            </h3>

            {/* Meta info */}
            <div className="flex flex-wrap items-center gap-3 text-sm font-medium text-gray-400">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                Episode {episode.episodeNumber}
              </span>
              <span className="text-white/20">|</span>
              <span className="border border-white/20 px-2 py-0.5 rounded text-xs text-gray-300">
                Dailymotion
              </span>
              <span className="text-white/20">|</span>
              <span className="text-xs text-gray-400">
                {new Date(episode.createdAt).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </span>
            </div>

            {/* Action buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href={watchUrl}
                className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white font-bold px-6 py-2.5 rounded-lg transition-all hover:scale-105 shadow-lg shadow-red-600/30 text-sm"
              >
                <Play size={16} className="fill-white" />
                Watch Episode {episode.episodeNumber}
              </Link>

              {embedUrl && (
                <a
                  href={`https://www.dailymotion.com/video/${cleanVideoId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white font-bold px-6 py-2.5 rounded-lg transition-all text-sm border border-white/10 hover:border-white/30"
                >
                  Open on Dailymotion ↗
                </a>
              )}
            </div>
          </div>

          {/* Slide counter */}
          <div className="absolute top-4 right-4 bg-black/60 backdrop-blur-sm border border-white/10 px-3 py-1.5 rounded-full text-xs font-bold text-gray-300">
            {current + 1} / {slides.length}
          </div>
        </div>

        {/* Progress bar */}
        {!isPaused && (
          <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-white/10">
            <div
              key={`${current}-${isPaused}`}
              className="h-full bg-red-600 origin-left"
              style={{
                animation: `slideProgress ${SLIDE_INTERVAL}ms linear forwards`,
              }}
            />
          </div>
        )}
      </div>

      {/* Thumbnail strip */}
      {slides.length > 1 && (
        <div className="flex gap-3 mt-4 overflow-x-auto pb-1 scrollbar-hide">
          {slides.map((slide, i) => (
            <button
              key={slide.episode._id}
              onClick={() => goTo(i)}
              className={`flex-shrink-0 relative w-24 h-16 rounded-lg overflow-hidden border-2 transition-all duration-200 ${
                i === current
                  ? "border-red-600 scale-105 shadow-lg shadow-red-600/30"
                  : "border-transparent opacity-50 hover:opacity-80 hover:border-white/30"
              }`}
            >
              <Image
                src={
                  slide.episode.thumbnail ||
                  slide.anime?.poster ||
                  "https://images.unsplash.com/photo-1578632738981-4330c00ce522?auto=format&fit=crop&q=80&w=400"
                }
                alt={`Slide ${i + 1}`}
                fill
                className="object-cover"
                unoptimized
              />
              <div className="absolute inset-0 bg-black/30 flex items-end p-1">
                <span className="text-[9px] font-bold text-white bg-red-600/80 px-1 rounded">
                  Ep {slide.episode.episodeNumber}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}

      <style>{`
        @keyframes slideProgress {
          from { width: 0%; }
          to   { width: 100%; }
        }
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
    </section>
  );
}
