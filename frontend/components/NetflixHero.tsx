"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { Play, ChevronLeft, ChevronRight, Zap } from "lucide-react";
import api from "@/lib/api";

interface HeroSlide {
  episode: {
    _id: string;
    title: string;
    episodeNumber: number;
    videoId: string;
    thumbnail: string;
    createdAt: string;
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
      const { data } = await api.get("/episodes/latest");
      setHeroSlides(data || []);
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

  if (heroLoading) return <div className="h-[70vh] bg-black animate-pulse" />;
  if (heroSlides.length === 0) return null;

  const current = heroSlides[heroIndex];
  const heroBg = current?.anime?.banner || current?.anime?.poster || current?.episode?.thumbnail;

  return (
    <section
      className="relative h-[80vh] w-full overflow-hidden"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {/* Background */}
      <div className={`absolute inset-0 transition-opacity duration-500 ${transitioning ? "opacity-0" : "opacity-100"}`}>
        <Image
          src={heroBg || ""}
          alt={current.anime.title}
          fill
          className="object-cover brightness-[0.6]"
          priority
          unoptimized
          sizes="100vw"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black via-black/40 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent" />
      </div>

      {/* Content */}
      <div className={`relative h-full flex flex-col justify-center px-6 md:px-16 max-w-7xl mx-auto gap-5 transition-all duration-400 ${transitioning ? "opacity-0 translate-y-4" : "opacity-100 translate-y-0"}`}>
        <div className="flex items-center gap-2">
          <Zap size={14} className="text-red-600 fill-red-600" />
          <span className="text-red-600 font-black tracking-widest text-[10px] uppercase">New Arrival</span>
        </div>
        
        <h1 className="text-5xl md:text-7xl font-black tracking-tighter text-white max-w-3xl leading-[0.9] uppercase">
          {current.anime.title}
        </h1>

        <div className="flex items-center gap-4 text-sm font-black uppercase tracking-widest text-gray-400">
          <span className="bg-red-600 text-white px-2 py-0.5 rounded italic">EP {current.episode.episodeNumber}</span>
          <span>{current.anime.releaseYear}</span>
          <span className="text-red-600">{current.anime.status}</span>
        </div>

        <p className="max-w-xl text-gray-300 text-sm md:text-base leading-relaxed line-clamp-3 font-medium">
          {current.anime.description}
        </p>

        <div className="flex items-center gap-4 pt-4">
          <Link
            href={`/watch/${current.episode._id}`}
            className="bg-white text-black px-10 py-4 rounded-xl font-black flex items-center gap-3 hover:bg-red-600 hover:text-white transition-all transform hover:scale-105 uppercase tracking-widest"
          >
            <Play size={20} className="fill-current" /> Watch Now
          </Link>
          <Link
            href={`/anime/${current.anime.slug}`}
            className="bg-white/10 backdrop-blur-md text-white border border-white/20 px-10 py-4 rounded-xl font-black hover:bg-white/20 transition-all uppercase tracking-widest"
          >
            Details
          </Link>
        </div>
      </div>

      {/* Controls */}
      <div className="absolute bottom-10 right-10 flex items-center gap-4 z-20">
        <button onClick={goPrev} className="w-12 h-12 rounded-full border border-white/20 flex items-center justify-center hover:bg-red-600 transition-all"><ChevronLeft /></button>
        <button onClick={goNext} className="w-12 h-12 rounded-full border border-white/20 flex items-center justify-center hover:bg-red-600 transition-all"><ChevronRight /></button>
      </div>

      {/* Progress Bar */}
      {!isPaused && (
        <div className="absolute top-0 left-0 right-0 h-1 bg-white/10 z-30">
          <div
            key={heroIndex}
            className="h-full bg-red-600"
            style={{ animation: `heroProgress ${SLIDE_INTERVAL}ms linear forwards` }}
          />
        </div>
      )}
    </section>
  );
}
