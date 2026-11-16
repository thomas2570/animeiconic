"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { CalendarDays, ArrowLeft, Clock, Sparkles, LayoutGrid, Rows, Play } from "lucide-react";
import api from "@/lib/api";
import DaySchedule from "@/components/DaySchedule";

const DAYS_OF_WEEK = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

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

export default function SchedulePage() {
  const [scheduleData, setScheduleData] = useState<WeeklyScheduleData>({});
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"tabs" | "grid">("tabs");

  const currentDayName = new Date().toLocaleDateString("en-US", { weekday: "long" });

  useEffect(() => {
    const fetchSchedule = async () => {
      try {
        const { data } = await api.get("/anime/schedule");
        setScheduleData(data || {});
      } catch (error) {
        console.error("Error fetching weekly schedule:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchSchedule();
  }, []);

  return (
    <div className="py-4 sm:py-6 pb-20 px-3 sm:px-6 md:px-12 max-w-[1600px] mx-auto flex flex-col gap-5 sm:gap-8">
      {/* Top Navigation & Title Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pb-4 sm:pb-5 border-b border-white/5">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#00cc4c]/15 text-[#00cc4c] border border-[#00cc4c]/30 shadow-md">
              <CalendarDays size={20} />
            </div>
            <div>
              <h1 className="text-lg sm:text-2xl md:text-3xl font-black tracking-tight text-white uppercase flex items-center gap-2">
                Donghua Release Schedule
              </h1>
              <p className="text-[11px] sm:text-xs text-gray-400 font-medium mt-0.5">
                Official weekly broadcast schedule • Synced daily with distributors
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {/* View Mode Toggle */}
          <div className="flex items-center bg-[#191a21] p-1 rounded-xl border border-white/10">
            <button
              onClick={() => setViewMode("tabs")}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                viewMode === "tabs"
                  ? "bg-[#00cc4c] text-black shadow-sm font-black"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              <Rows size={13} /> Tabs
            </button>
            <button
              onClick={() => setViewMode("grid")}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                viewMode === "grid"
                  ? "bg-[#00cc4c] text-black shadow-sm font-black"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              <LayoutGrid size={13} /> Full Week
            </button>
          </div>

          <Link
            href="/"
            className="flex items-center gap-1 text-gray-400 hover:text-white transition-colors text-xs font-bold px-2.5 py-1.5 bg-white/5 rounded-xl border border-white/10"
          >
            <ArrowLeft size={14} /> Home
          </Link>
        </div>
      </div>

      {/* Main Content Area */}
      {viewMode === "tabs" ? (
        <DaySchedule showAllLink={false} />
      ) : (
        /* Full Week Grid View */
        <div className="flex flex-col gap-4 sm:gap-6">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 md:gap-5">
              {[...Array(7)].map((_, i) => (
                <div key={i} className="h-64 bg-[#1f2029] rounded-2xl animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 md:gap-5">
              {DAYS_OF_WEEK.map((day) => {
                const items = scheduleData[day] || [];
                const isToday = day.toLowerCase() === currentDayName.toLowerCase();

                return (
                  <section
                    key={day}
                    className={`bg-[#16181f] rounded-2xl border transition-all duration-200 flex flex-col overflow-hidden ${
                      isToday
                        ? "border-[#00cc4c] shadow-[0_0_20px_rgba(0,204,76,0.15)] ring-1 ring-[#00cc4c]/50"
                        : "border-white/5 hover:border-white/15"
                    }`}
                  >
                    {/* Day Header */}
                    <div
                      className={`p-3 sm:p-3.5 border-b flex items-center justify-between ${
                        isToday
                          ? "bg-gradient-to-r from-[#00cc4c]/20 to-transparent border-[#00cc4c]/30"
                          : "bg-white/[0.02] border-white/5"
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isToday ? "bg-[#00cc4c] animate-ping" : "bg-gray-500"
                          }`}
                        />
                        <h2 className="text-sm sm:text-base font-black uppercase tracking-tight text-white">
                          {day}
                        </h2>
                        {isToday && (
                          <span className="text-[8px] font-black uppercase px-1.5 py-0.2 rounded-full bg-[#00cc4c] text-black">
                            Today
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-gray-400 font-bold flex items-center gap-1">
                        <Clock size={11} /> {items.length} Shows
                      </span>
                    </div>

                    {/* Shows List */}
                    <div className="p-2 sm:p-2.5 flex-1 flex flex-col gap-1.5 max-h-[480px] overflow-y-auto episodes-scroll">
                      {items.length === 0 ? (
                        <p className="text-gray-500 text-xs text-center py-6">
                          No shows scheduled
                        </p>
                      ) : (
                        items.map((item, idx) => {
                          const { anime, latestEpisode } = item;
                          if (!anime) return null;

                          return (
                            <div
                              key={anime._id || idx}
                              className="group flex items-center gap-2.5 p-1.5 rounded-xl bg-white/[0.02] hover:bg-white/[0.06] border border-white/5 hover:border-[#00cc4c]/40 transition-all duration-200"
                            >
                              <Link
                                href={`/anime/${anime.slug}`}
                                className="w-10 h-14 aspect-[2/3] relative rounded-lg overflow-hidden border border-white/10 flex-shrink-0 bg-[#22242b]"
                              >
                                <Image
                                  src={
                                    anime.poster ||
                                    "https://images.unsplash.com/photo-1541562232579-512a21360020?q=80&w=400"
                                  }
                                  alt={anime.title}
                                  fill
                                  className="object-cover group-hover:scale-108 transition-transform duration-300"
                                  unoptimized
                                  sizes="40px"
                                />
                              </Link>

                              <div className="flex flex-col min-w-0 flex-1">
                                <Link
                                  href={`/anime/${anime.slug}`}
                                  className="text-xs font-bold text-gray-200 group-hover:text-[#00cc4c] transition-colors truncate"
                                  title={anime.title}
                                >
                                  {anime.title}
                                </Link>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  <span className="text-[9px] text-gray-500 font-semibold">
                                    {anime.releaseYear || 2024}
                                  </span>
                                  {latestEpisode && (
                                    <span className="text-[8px] font-black px-1.5 py-0.2 rounded bg-[#00cc4c]/20 text-[#00cc4c] border border-[#00cc4c]/30">
                                      EP {latestEpisode.episodeNumber}
                                    </span>
                                  )}
                                </div>
                              </div>

                              {latestEpisode ? (
                                <Link
                                  href={`/watch/${latestEpisode._id}`}
                                  title={`Watch EP ${latestEpisode.episodeNumber}`}
                                  className="w-7 h-7 rounded-lg bg-[#00cc4c] hover:bg-[#00e655] text-black flex items-center justify-center flex-shrink-0 transition-transform active:scale-95 shadow-sm"
                                >
                                  <Play size={12} className="fill-black ml-0.5" />
                                </Link>
                              ) : (
                                <Link
                                  href={`/anime/${anime.slug}`}
                                  className="text-[9px] font-bold text-gray-400 hover:text-white px-2 py-0.5 bg-white/5 rounded flex-shrink-0"
                                >
                                  View
                                </Link>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
