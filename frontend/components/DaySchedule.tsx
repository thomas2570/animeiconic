"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { CalendarDays, Play, Bookmark, Sparkles, Clock, ChevronRight } from "lucide-react";
import api from "@/lib/api";
import { cn } from "@/lib/utils";

const DAYS_OF_WEEK = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const DAY_SHORT: Record<string, string> = {
  Monday: "Mon",
  Tuesday: "Tue",
  Wednesday: "Wed",
  Thursday: "Thu",
  Friday: "Fri",
  Saturday: "Sat",
  Sunday: "Sun",
};

interface ScheduleItem {
  anime: {
    _id: string;
    title: string;
    slug: string;
    poster?: string;
    banner?: string;
    genres?: string[];
    status?: string;
    releaseYear?: number;
    rating?: number;
  };
  latestEpisode?: {
    _id: string;
    episodeNumber: number;
    createdAt?: string;
    updatedAt?: string;
  };
}

type WeeklyScheduleData = Record<string, ScheduleItem[]>;

interface DayScheduleProps {
  initialDay?: string;
  showAllLink?: boolean;
}

export default function DaySchedule({ initialDay, showAllLink = true }: DayScheduleProps) {
  const [scheduleData, setScheduleData] = useState<WeeklyScheduleData>({});
  const [loading, setLoading] = useState(true);
  const [bookmarks, setBookmarks] = useState<string[]>([]);

  // Current day detection (e.g. "Sunday")
  const currentDayName = new Date().toLocaleDateString("en-US", { weekday: "long" });
  const [activeDay, setActiveDay] = useState<string>(initialDay || currentDayName);

  useEffect(() => {
    const fetchSchedule = async () => {
      try {
        const { data } = await api.get("/anime/schedule");
        setScheduleData(data || {});
      } catch (err) {
        console.error("Failed to fetch weekly schedule:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchSchedule();

    try {
      const stored = JSON.parse(localStorage.getItem("bookmarks") || "[]");
      setBookmarks(stored.map((b: any) => b._id));
    } catch {
      // Ignore localStorage read errors
    }
  }, []);

  const toggleBookmark = (e: React.MouseEvent, anime: any) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      const stored: any[] = JSON.parse(localStorage.getItem("bookmarks") || "[]");
      const isBookmarked = stored.some((b) => b._id === anime._id);
      let updated: any[];
      if (isBookmarked) {
        updated = stored.filter((b) => b._id !== anime._id);
        setBookmarks((prev) => prev.filter((id) => id !== anime._id));
      } else {
        updated = [...stored, anime];
        setBookmarks((prev) => [...prev, anime._id]);
      }
      localStorage.setItem("bookmarks", JSON.stringify(updated));
    } catch (err) {
      console.error("Bookmark toggle error:", err);
    }
  };

  const activeItems = scheduleData[activeDay] || [];

  return (
    <section className="w-full bg-[#16181f]/90 border border-white/5 rounded-2xl p-3 sm:p-4 lg:p-5 backdrop-blur-md shadow-2xl relative overflow-hidden">
      {/* Background glow decoration */}
      <div className="absolute -top-32 -left-32 w-64 h-64 bg-[#00cc4c]/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -right-32 w-64 h-64 bg-red-600/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 mb-3 sm:mb-4 relative z-10">
        <div>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <div className="p-1 sm:p-1.5 rounded-lg bg-[#00cc4c]/15 text-[#00cc4c] border border-[#00cc4c]/30">
              <CalendarDays size={15} className="animate-pulse" />
            </div>
            <h2 className="text-sm sm:text-lg lg:text-xl font-bold uppercase tracking-tight text-white flex items-center gap-1.5">
              Weekly Release Schedule
            </h2>
            <span className="inline-flex items-center gap-1 text-[8px] sm:text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.2 rounded-full bg-[#00cc4c]/20 text-[#00cc4c] border border-[#00cc4c]/30">
              <Sparkles size={9} /> Day-Wise
            </span>
          </div>
          <p className="text-[10px] sm:text-xs text-gray-400 mt-0.5 font-medium">
            Daily Donghua broadcast schedule • Select a day to view releases
          </p>
        </div>

        {showAllLink && (
          <Link
            href="/schedule"
            className="self-start sm:self-auto inline-flex items-center gap-1 text-[10px] sm:text-xs font-bold uppercase tracking-wider text-[#00cc4c] hover:text-[#00e655] transition-colors group bg-white/5 hover:bg-white/10 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl border border-white/10"
          >
            <span>Full Week View</span>
            <ChevronRight size={12} className="group-hover:translate-x-0.5 transition-transform" />
          </Link>
        )}
      </div>

      {/* ── 7-Day Grid: Sleek, slim & responsive ── */}
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5 md:gap-2 mb-3 sm:mb-4 relative z-10">
        {DAYS_OF_WEEK.map((day) => {
          const isToday = day.toLowerCase() === currentDayName.toLowerCase();
          const isActive = day === activeDay;
          const itemCount = scheduleData[day]?.length || 0;

          return (
            <button
              key={day}
              onClick={() => setActiveDay(day)}
              className={cn(
                "relative flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 py-1.5 sm:py-2 px-1 sm:px-2 rounded-lg sm:rounded-xl transition-all duration-200 cursor-pointer select-none min-h-[34px] sm:min-h-[38px]",
                isActive
                  ? "bg-[#00cc4c] text-black shadow-[0_0_12px_rgba(0,204,76,0.25)] font-bold scale-[1.01]"
                  : isToday
                    ? "bg-[#1f222b] text-white border border-[#00cc4c]/50 hover:bg-[#272b37]"
                    : "bg-[#181a22] text-gray-300 hover:text-white hover:bg-[#222530] border border-white/5"
              )}
            >
              {/* Day Label */}
              <span className="text-[10px] sm:text-xs font-bold uppercase tracking-tight leading-none">
                {DAY_SHORT[day]}
              </span>

              {/* Counter & Today Dot */}
              <div className="flex items-center gap-1 leading-none">
                {isToday && (
                  <span
                    className={cn(
                      "w-1.5 h-1.5 rounded-full shrink-0",
                      isActive ? "bg-black" : "bg-[#00cc4c] animate-pulse"
                    )}
                  />
                )}
                {!loading && itemCount > 0 && (
                  <span
                    className={cn(
                      "text-[9px] sm:text-[10px] font-semibold px-1 rounded-full leading-none",
                      isActive ? "bg-black/20 text-black" : "text-gray-400"
                    )}
                  >
                    {itemCount}
                  </span>
                )}
              </div>

              {/* Today text badge on md+ */}
              {isToday && (
                <span
                  className={cn(
                    "hidden md:inline-block text-[8px] font-bold uppercase px-1 py-0.2 rounded leading-none shrink-0",
                    isActive ? "bg-black/20 text-black" : "text-[#00cc4c]"
                  )}
                >
                  Today
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Shows Grid for Selected Day */}
      <div className="relative z-10">
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-7 gap-2 sm:gap-3.5">
            {[...Array(7)].map((_, i) => (
              <div key={i} className="flex flex-col gap-1.5">
                <div className="aspect-[2/3] bg-white/5 rounded-xl animate-pulse" />
                <div className="h-3 w-3/4 bg-white/5 rounded animate-pulse" />
                <div className="h-2 w-1/2 bg-white/5 rounded animate-pulse" />
              </div>
            ))}
          </div>
        ) : activeItems.length === 0 ? (
          <div className="py-8 text-center flex flex-col items-center justify-center gap-1.5">
            <Clock size={24} className="text-gray-600 mb-1" />
            <p className="text-gray-400 font-semibold text-xs sm:text-sm">No Donghua scheduled for {activeDay} yet.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-7 gap-2 sm:gap-3 md:gap-4">
            {activeItems.map((item) => {
              const { anime, latestEpisode } = item;
              if (!anime) return null;
              const isBookmarked = bookmarks.includes(anime._id);

              return (
                <div
                  key={anime._id}
                  className="group relative flex flex-col gap-1.5 transition-transform duration-200 hover:-translate-y-0.5"
                >
                  {/* Poster Box */}
                  <div className="aspect-[2/3] relative rounded-xl overflow-hidden border border-white/10 bg-[#1e2027] shadow-sm group-hover:border-[#00cc4c]/50 transition-all duration-200">
                    <Image
                      src={
                        anime.poster ||
                        "https://images.unsplash.com/photo-1541562232579-512a21360020?q=80&w=400"
                      }
                      alt={anime.title}
                      fill
                      className="object-cover group-hover:scale-106 transition-transform duration-500"
                      unoptimized
                      referrerPolicy="no-referrer"
                      sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 160px"
                    />

                    {/* Top Status */}
                    <div className="absolute top-1.5 left-1.5 z-10">
                      <span className="text-[8px] sm:text-[9px] font-black px-1.5 py-0.2 rounded-full uppercase tracking-tighter bg-[#00cc4c] text-black shadow-sm">
                        {anime.status || "Ongoing"}
                      </span>
                    </div>

                    {/* Bottom Episode Badge */}
                    <div className="absolute bottom-1.5 left-1.5 right-1.5 z-10 flex items-center justify-between">
                      <span className="text-[9px] sm:text-[10px] font-black px-1.5 py-0.2 rounded uppercase tracking-wider bg-black/85 text-[#00cc4c] border border-[#00cc4c]/40 backdrop-blur-sm">
                        {latestEpisode ? `EP ${latestEpisode.episodeNumber}` : "New"}
                      </span>
                      {anime.rating && (
                        <span className="text-[8px] sm:text-[9px] font-black px-1 py-0.2 rounded bg-amber-500/90 text-black">
                          ★ {anime.rating}
                        </span>
                      )}
                    </div>

                    {/* Hover/Tap Overlay */}
                    <Link
                      href={latestEpisode ? `/watch/${latestEpisode._id}` : `/anime/${anime.slug}`}
                      className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col justify-center items-center gap-1 p-2 z-20"
                    >
                      <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#00cc4c] text-black flex items-center justify-center shadow-lg transform scale-75 group-hover:scale-100 transition-transform">
                        <Play size={14} className="fill-black ml-0.5" />
                      </div>
                      <span className="text-[9px] font-black uppercase tracking-wider text-white bg-black/80 px-2 py-0.5 rounded">
                        Watch
                      </span>
                    </Link>

                    {/* Bookmark Button */}
                    <button
                      onClick={(e) => toggleBookmark(e, anime)}
                      aria-label="Bookmark"
                      className={`absolute top-1.5 right-1.5 z-30 w-6 h-6 rounded-md flex items-center justify-center transition-all ${
                        isBookmarked
                          ? "bg-red-600 text-white"
                          : "bg-black/60 text-white opacity-0 group-hover:opacity-100 hover:bg-red-600"
                      }`}
                    >
                      <Bookmark size={11} className={isBookmarked ? "fill-white" : ""} />
                    </button>
                  </div>

                  {/* Title & Metadata */}
                  <div className="flex flex-col gap-0.5 px-0.5">
                    <Link
                      href={`/anime/${anime.slug}`}
                      className="font-bold text-xs sm:text-sm text-gray-200 line-clamp-1 group-hover:text-[#00cc4c] transition-colors leading-tight"
                      title={anime.title}
                    >
                      {anime.title}
                    </Link>
                    <div className="text-[10px] text-gray-500 flex items-center gap-1 font-semibold">
                      <span>{anime.releaseYear || 2024}</span>
                      <span>•</span>
                      <span className="text-[#00cc4c] font-bold">
                        {latestEpisode ? `EP ${latestEpisode.episodeNumber}` : "Air"}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
