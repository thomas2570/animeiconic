"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { Clock, Trash2, Play } from "lucide-react";
import { useModal } from "@/context/ModalContext";

export default function HistoryPage() {
  const [history, setHistory] = useState<any[]>([]);
  const { confirm } = useModal();

  useEffect(() => {
    try {
      const stored = localStorage.getItem("watch_history");
      if (stored) setHistory(JSON.parse(stored));
    } catch {}
  }, []);

  const clearHistory = async () => {
    const ok = await confirm({
      title: "Clear Watch History",
      message: "Are you sure you want to clear all your watch history? This action cannot be undone.",
      confirmText: "Clear All",
      cancelText: "Cancel",
      variant: "danger",
    });
    if (ok) {
      localStorage.removeItem("watch_history");
      setHistory([]);
    }
  };

  const removeItem = (episodeId: string) => {
    const updated = history.filter((h) => h.episodeId !== episodeId);
    setHistory(updated);
    localStorage.setItem("watch_history", JSON.stringify(updated));
  };

  return (
    <div className="min-h-screen py-4 sm:py-6 pb-20 px-3 sm:px-6 md:px-8 max-w-[1400px] mx-auto flex flex-col gap-5 sm:gap-8">
      <div className="flex items-center justify-between pb-3 border-b border-white/5">
        <div>
          <h1 className="text-xl sm:text-3xl font-black tracking-tight text-white uppercase border-l-3 border-[#00cc4c] pl-3">
            Watch History
          </h1>
          <p className="text-gray-400 text-xs pl-3 mt-0.5">{history.length} episodes watched</p>
        </div>
        {history.length > 0 && (
          <button
            onClick={clearHistory}
            className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-red-500 transition-colors bg-white/5 border border-white/10 px-3 py-1.5 rounded-xl cursor-pointer"
          >
            <Trash2 size={13} /> Clear All
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <div className="py-16 text-center flex flex-col items-center gap-4">
          <Clock size={48} className="text-gray-700" />
          <div>
            <p className="text-base sm:text-lg font-bold text-gray-400">No watch history yet</p>
            <p className="text-gray-600 text-xs mt-1">Episodes you watch will automatically appear here.</p>
          </div>
          <Link
            href="/"
            className="bg-[#00cc4c] text-black px-5 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider transition-all"
          >
            Browse Donghua
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5 sm:gap-3.5">
          {history.slice().reverse().map((item) => (
            <div
              key={item.episodeId}
              className="bg-[#16181f] border border-white/5 rounded-xl p-2.5 sm:p-3.5 flex items-center gap-3 group hover:border-[#00cc4c]/40 transition-all"
            >
              <Link
                href={`/watch/${item.episodeId}`}
                className="w-24 sm:w-32 aspect-video relative rounded-lg overflow-hidden flex-shrink-0 bg-black"
              >
                <Image
                  src={item.thumbnail || "https://images.unsplash.com/photo-1541562232579-512a21360020?q=80&w=400"}
                  alt={item.title || "Episode"}
                  fill
                  className="object-cover group-hover:scale-108 transition-transform duration-300"
                  unoptimized
                />
                <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <Play className="fill-white text-white" size={18} />
                </div>
              </Link>
              
              <div className="flex flex-col min-w-0 flex-1 gap-0.5">
                <Link
                  href={`/watch/${item.episodeId}`}
                  className="font-bold text-xs sm:text-sm text-gray-200 group-hover:text-[#00cc4c] transition-colors truncate"
                >
                  {item.animeName || item.title}
                </Link>
                <div className="flex items-center gap-2 text-[10px] text-gray-500 font-semibold">
                  <span className="text-[#00cc4c]">EP {item.episodeNumber}</span>
                  <span>•</span>
                  <span>
                    {item.watchedAt ? new Date(item.watchedAt).toLocaleDateString() : "Recently"}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  href={`/watch/${item.episodeId}`}
                  className="bg-[#00cc4c] hover:bg-[#00b040] text-black font-black text-[11px] px-3 py-1.5 rounded-lg uppercase tracking-wider flex items-center gap-1 shadow-sm"
                >
                  <Play size={11} className="fill-black" />
                  <span className="hidden sm:inline">Resume</span>
                </Link>
                <button
                  onClick={() => removeItem(item.episodeId)}
                  className="p-1.5 text-gray-500 hover:text-red-400 transition-colors cursor-pointer"
                  title="Remove from history"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
