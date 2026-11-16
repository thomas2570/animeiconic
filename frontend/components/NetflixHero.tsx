"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { Play, ChevronLeft, ChevronRight, Zap, Info, Clock } from "lucide-react";
import api from "@/lib/api";

interface HeroSlide {
  episode: {
    _id: string;
    title: string;
    episodeNumber: number;
    videoId: string;
    thumbnail: string;
    createdAt: string;
    updatedAt?: string;
    source: string;
  };
  anime: {
    _id: string;
    title: string;
    slug: string;
    poster: string;
    banner?: string;
    description: string;
    status: string;
    releaseYear: number;
  };
}

const SLIDE_INTERVAL = 6000;

export default function NetflixHero({ slides }: { slides?: HeroSlide[] }) {
  const [heroSlides, setHeroSlides] = useState<HeroSlide[]>([]);
  const [heroIndex, setHeroIndex] = useState(0);
  const [heroLoading, setHeroLoading] = useState(true);
  const [transitioning, setTransitioning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const fetchHero = async () => {
    try {
      const { data } = await api.get("/episodes/latest?limit=100");
      const items = data || [];
      const todayStr = new Date().toDateString();
      const yest = new Date();
      yest.setDate(yest.getDate() - 1);
      const yestStr = yest.toDateString();

      const todayItems = items.filter((item: any) => new Date(item.episode?.createdAt || item.episode?.updatedAt).toDateString() === todayStr);
      const yesterdayItems = items.filter((item: any) => new Date(item.episode?.createdAt || item.episode?.updatedAt).toDateString() === yestStr);
      const daily = [...todayItems, ...yesterdayItems];
      setHeroSlides(daily.length > 0 ? daily : items.slice(0, 20));
    } catch (err) {
      console.error("Hero slider error:", err);
    } finally {
      setHeroLoading(false);
    }
  };

  useEffect(() => {
    if (slides && slides.length > 0) {
      setHeroSlides(slides);
      setHeroLoading(false);
    } else if (!slides) {
      fetchHero();
      const refreshInterval = setInterval(fetchHero, 300000);
      return () => clearInterval(refreshInterval);
    }
  }, [slides]);

  const goTo = useCallback((idx: number) => {
    if (transitioning) return;
    setTransitioning(true);
    setTimeout(() => {
      setHeroIndex(idx);
      setTransitioning(false);
    }, 400);
  }, [transitioning]);

  const goNext = useCallback(() => {
    if (heroSlides.length < 2) return;
    goTo((heroIndex + 1) % heroSlides.length);
  }, [heroIndex, heroSlides.length, goTo]);

  const goPrev = useCallback(() => {
    if (heroSlides.length < 2) return;
    goTo((heroIndex - 1 + heroSlides.length) % heroSlides.length);
  }, [heroIndex, heroSlides.length, goTo]);

  useEffect(() => {
    if (heroSlides.length < 2 || isPaused) return;
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(goNext, SLIDE_INTERVAL);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [heroSlides.length, isPaused, goNext]);

  const [bgFailed, setBgFailed] = useState<Record<number, boolean>>({});

  if (heroLoading) return <div className="h-[48vh] sm:h-[60vh] md:h-[70vh] bg-black animate-pulse" />;
  if (heroSlides.length === 0) return null;

  const current = heroSlides[heroIndex];
  const heroBg = !bgFailed[heroIndex] && current?.anime?.banner && !current?.anime?.banner.includes("dmcdn.net")
    ? current?.anime?.banner
    : current?.anime?.poster || current?.episode?.thumbnail;

  return (
    <section
      className="relative h-[48vh] sm:h-[58vh] md:h-[72vh] w-full overflow-hidden"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {/* Background Image & Overlays */}
      <div className={`absolute inset-0 transition-opacity duration-500 ${transitioning ? "opacity-0" : "opacity-100"}`}>
        <Image
          key={`${heroIndex}-${bgFailed[heroIndex] ? "fallback" : "main"}`}
          src={heroBg || ""}
          alt={current.anime.title}
          fill
          className="object-cover brightness-[0.55] object-center"
          priority
          unoptimized
          sizes="100vw"
          onError={() => {
            if (!bgFailed[heroIndex]) {
              setBgFailed((prev) => ({ ...prev, [heroIndex]: true }));
            }
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/50 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#111319] via-black/20 to-transparent" />
      </div>

      {/* Content */}
      {(() => {
        const itemDate = new Date(current.episode?.createdAt || current.episode?.updatedAt || Date.now());
        const isToday = itemDate.toDateString() === new Date().toDateString();
        const yest = new Date();
        yest.setDate(yest.getDate() - 1);
        const isYesterday = itemDate.toDateString() === yest.toDateString();

        return (
          <div className={`relative h-full flex flex-col justify-center px-4 sm:px-8 md:px-16 max-w-7xl mx-auto gap-2.5 sm:gap-4 transition-all duration-400 ${transitioning ? "opacity-0 translate-y-3" : "opacity-100 translate-y-0"}`}>
            <div className="flex items-center gap-2">
              {isToday ? (
                <span className="px-2.5 py-0.5 rounded-full bg-[#00cc4c] text-black font-black tracking-widest text-[9px] sm:text-[10px] uppercase flex items-center gap-1 shadow-md shadow-[#00cc4c]/30">
                  <Zap size={10} className="fill-black" /> Today&apos;s Release
                </span>
              ) : isYesterday ? (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-500 text-black font-black tracking-widest text-[9px] sm:text-[10px] uppercase flex items-center gap-1 shadow-md shadow-amber-500/30">
                  <Clock size={10} className="fill-black" /> Yesterday&apos;s Update
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full bg-blue-600 text-white font-black tracking-widest text-[9px] sm:text-[10px] uppercase flex items-center gap-1">
                  <Zap size={10} className="fill-white" /> Recent Release
                </span>
              )}
              <span className="text-[#ffd175] font-black text-[9px] sm:text-[11px] uppercase tracking-wider">
                {isToday ? "Freshly Broadcasted Today" : "Broadcasted Yesterday"}
              </span>
            </div>
            
            <h1 className="text-2xl sm:text-4xl md:text-5xl lg:text-6xl font-black tracking-tighter text-white max-w-2xl leading-[1.05] uppercase">
              {current.anime.title}
            </h1>

            <div className="flex items-center gap-2.5 sm:gap-3 text-xs sm:text-sm font-bold uppercase tracking-wider text-gray-400">
              <span className="bg-red-600 text-white px-2 py-0.5 rounded text-[10px] sm:text-xs font-black">
                EP {current.episode.episodeNumber}
              </span>
              <span>{current.anime.releaseYear}</span>
              <span>•</span>
              <span className="text-[#00cc4c]">{current.anime.status}</span>
            </div>

            <p className="max-w-lg text-gray-300 text-xs sm:text-sm leading-relaxed line-clamp-2 sm:line-clamp-3 font-medium">
              {current.anime.description}
            </p>

            {/* Compact, touch-friendly buttons */}
            <div className="flex items-center gap-2.5 sm:gap-3 pt-2 sm:pt-3">
              <Link
                href={`/watch/${current.episode._id}`}
                className="bg-[#00cc4c] hover:bg-[#00b040] text-black px-4 py-2 sm:px-6 sm:py-3 rounded-xl font-black flex items-center gap-2 transition-all transform hover:scale-105 active:scale-95 uppercase tracking-wider text-xs sm:text-sm shadow-lg shadow-[#00cc4c]/20 cursor-pointer"
              >
                <Play size={14} className="fill-black" /> Watch Now
              </Link>
              <Link
                href={`/anime/${current.anime.slug}`}
                className="bg-white/10 hover:bg-white/20 backdrop-blur-md text-white border border-white/20 px-3.5 py-2 sm:px-5 sm:py-3 rounded-xl font-bold flex items-center gap-1.5 transition-all active:scale-95 uppercase tracking-wider text-xs sm:text-sm cursor-pointer"
              >
                <Info size={14} /> Details
              </Link>
            </div>
          </div>
        );
      })()}

      {/* Navigation Arrows */}
      <div className="absolute bottom-3 right-3 sm:bottom-6 sm:right-6 flex items-center gap-2 z-20">
        <button
          onClick={goPrev}
          aria-label="Previous slide"
          className="w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-black/60 border border-white/20 flex items-center justify-center hover:bg-[#00cc4c] hover:text-black hover:border-[#00cc4c] transition-all cursor-pointer"
        >
          <ChevronLeft size={16} />
        </button>
        <button
          onClick={goNext}
          aria-label="Next slide"
          className="w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-black/60 border border-white/20 flex items-center justify-center hover:bg-[#00cc4c] hover:text-black hover:border-[#00cc4c] transition-all cursor-pointer"
        >
          <ChevronRight size={16} />
        </button>
      </div>

      {/* Progress Bar */}
      {!isPaused && (
        <div className="absolute top-0 left-0 right-0 h-1 bg-white/10 z-30">
          <div
            key={heroIndex}
            className="h-full bg-[#00cc4c]"
            style={{ animation: `heroProgress ${SLIDE_INTERVAL}ms linear forwards` }}
          />
        </div>
      )}
    </section>
  );
}
