"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { CalendarDays, ArrowLeft, Clock } from "lucide-react";
import api from "@/lib/api";

const HARDCODED_SCHEDULE = [
  {
    day: "Monday",
    animes: [
      "Under the Gate",
      "Delta: Creator Player",
      "To Be Winner"
    ]
  },
  {
    day: "Tuesday",
    animes: [
      "Aliens Among Immortals",
      "Gu An",
      "Ascendants of the Nine Suns",
      "Swallowed star"
    ]
  },
  {
    day: "Wednesday",
    animes: [
      "Slay the Gods Season 2",
      "The Supreme Dantian",
      "Raised by Demons: Panda Li",
      "A Will Eternal Season 4",
      "Shrouding the Heavens"
    ]
  },
  {
    day: "Thursday",
    animes: [
      "Ever Night",
      "Against the Gods",
      "My Tomb Can Nourish Cultivation",
      "Oriental Martial Academy",
      "Alchemy Supreme",
      "Big Brother",
      "Peerless battle spirit"
    ]
  },
  {
    day: "Friday",
    animes: [
      "Divine Love 2",
      "The Demon hunter",
      "The Great Ruler",
      "The Great Ruler: Chibi Version",
      "Lingwu Continent",
      "Stay Low Profile, Sect Chief",
      "Perfect World"
    ]
  },
  {
    day: "Saturday",
    animes: [
      "A Mortal's Journey to Immortality",
      "Beyond Time’s Gaze",
      "A Good Day to Ascend",
      "The Eternal Supreme : Li Yunxiao",
      "Soul Land 2 The Peerless Tang Clan",
      "Battle Through the Heavens Season 5"
    ]
  },
  {
    day: "Sunday",
    animes: [
      "Renegade Immortal",
      "Tales of Herding Gods",
      "Urban Miracle Doctor",
      "Primeval Overlord",
      "Golden Curse",
      "In Search of Gods",
      "Memory Management Bureau"
    ]
  }
];

export default function SchedulePage() {
  const [allAnime, setAllAnime] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const { data } = await api.get("/anime?limit=1000");
        setAllAnime(data.animeList || []);
      } catch (error) {
        console.error("Error fetching anime:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchAll();
  }, []);

  const byDay = HARDCODED_SCHEDULE.map((scheduleDay) => ({
    day: scheduleDay.day,
    items: scheduleDay.animes.map((title) => {
      const anime = allAnime.find((a) => a.title.toLowerCase() === title.toLowerCase());
      return { title, anime };
    }),
  }));

  return (
    <div className="pt-24 pb-20 px-4 md:px-12 max-w-[1400px] mx-auto flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl md:text-4xl font-black tracking-tighter text-white uppercase flex items-center gap-3">
          <CalendarDays className="text-[#00cc4c]" size={34} /> Weekly Schedule
        </h1>
        <Link href="/" className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors text-sm">
          <ArrowLeft size={18} /> Back Home
        </Link>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-40 bg-[#2a2b2f] rounded-xl animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {byDay.map(({ day, items }) => (
            <section key={day} className="bg-[#2a2b2f] border border-white/5 rounded-xl overflow-hidden">
              <div className="p-4 border-b border-white/5 flex items-center justify-between">
                <h2 className="df-title text-sm">{day}</h2>
                <span className="text-[10px] text-gray-500 font-black uppercase tracking-widest flex items-center gap-1">
                  <Clock size={11} /> {items.length} Shows
                </span>
              </div>
              <div className="p-3 space-y-2">
                {items.length === 0 ? (
                  <p className="text-gray-600 text-xs text-center py-4">No schedule available</p>
                ) : (
                  items.map((item, idx) => {
                    const anime = item.anime;
                    return (
                      <div key={idx} className="flex items-center gap-3 group">
                        {anime ? (
                          <Link href={`/anime/${anime.slug}`} className="flex items-center gap-3 flex-1 min-w-0">
                            <div className="w-10 h-14 aspect-[2/3] relative rounded-md overflow-hidden border border-white/10 flex-shrink-0 bg-[#2a2b2f]">
                              {anime.poster && (
                                <Image
                                  src={anime.poster}
                                  alt={anime.title}
                                  fill
                                  className="object-cover"
                                  unoptimized
                                  sizes="40px"
                                />
                              )}
                            </div>
                            <div className="flex flex-col min-w-0">
                              <h3 className="text-xs font-bold text-white group-hover:text-[#00cc4c] transition-colors truncate">
                                {anime.title}
                              </h3>
                              <div className="text-[10px] text-gray-500 font-bold mt-0.5">
                                {anime.status || "Ongoing"}
                              </div>
                            </div>
                          </Link>
                        ) : (
                          <div className="flex items-center gap-3 flex-1 min-w-0 opacity-50 cursor-not-allowed">
                            <div className="w-10 h-14 aspect-[2/3] relative rounded-md overflow-hidden border border-white/10 flex-shrink-0 bg-[#2a2b2f]" />
                            <div className="flex flex-col min-w-0">
                              <h3 className="text-xs font-bold text-white truncate">
                                {item.title}
                              </h3>
                              <div className="text-[10px] text-gray-500 font-bold mt-0.5">
                                Pending Import
                              </div>
                            </div>
                          </div>
                        )}
                        {anime && (
                          <Link
                            href={`/anime/${anime.slug}`}
                            className="text-[10px] font-black uppercase bg-[#00cc4c] text-black px-2.5 py-1 rounded-md hover:bg-[#00a63e] transition-colors flex-shrink-0"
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
          ))}
        </div>
      )}
    </div>
  );
}
