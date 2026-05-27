"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { Clock, Trash2, Play } from "lucide-react";

export default function HistoryPage() {
  const [history, setHistory] = useState<any[]>([]);

  useEffect(() => {
    const stored = localStorage.getItem("watch_history");
    if (stored) setHistory(JSON.parse(stored));
  }, []);

  const clearHistory = () => {
    if (confirm("Clear all watch history?")) {
      localStorage.removeItem("watch_history");
      setHistory([]);
    }
  };

  const removeItem = (episodeId: string) => {
    const updated = history.filter(h => h.episodeId !== episodeId);
    setHistory(updated);
    localStorage.setItem("watch_history", JSON.stringify(updated));
  };

  return (
    <div className="min-h-screen pt-28 pb-20 px-4 md:px-8 max-w-[1400px] mx-auto flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-black tracking-tighter text-white uppercase border-l-4 border-red-600 pl-4">Watch History</h1>
          <p className="text-gray-400 text-sm pl-5 mt-1">{history.length} episodes watched</p>
        </div>
        {history.length > 0 && (
          <button onClick={clearHistory} className="flex items-center gap-2 text-sm text-gray-400 hover:text-red-500 transition-colors bg-white/5 border border-white/10 px-4 py-2 rounded-xl">
            <Trash2 size={16} /> Clear All
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <div className="py-20 text-center flex flex-col items-center gap-6">
          <Clock size={64} className="text-gray-700" />
          <div>
            <p className="text-xl font-bold text-gray-400">No watch history yet</p>
            <p className="text-gray-600 text-sm mt-2">Episodes you watch will automatically appear here.</p>
          </div>
          <Link href="/" className="bg-red-600 hover:bg-red-700 text-white px-8 py-3 rounded-xl font-bold transition-all">
            Browse Anime
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {history.slice().reverse().map((item) => (
            <div key={item.episodeId} className="bg-[#0f0f0f] border border-white/10 rounded-2xl p-4 flex items-center gap-4 group hover:border-white/20 transition-all">
              <div className="w-32 aspect-video relative rounded-xl overflow-hidden flex-shrink-0 bg-white/5">
                <Image src={item.thumbnail || "https://images.unsplash.com/photo-1541562232579-512a21360020?q=80&w=400"} alt={item.title} fill className="object-cover" />
                <div className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <Play className="fill-white text-white" size={24} />
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs text-red-500 font-bold uppercase">{item.animeName}</p>
                <h3 className="font-bold text-white truncate">{item.title || `Episode ${item.episodeNumber}`}</h3>
                <p className="text-xs text-gray-500 mt-1 flex items-center gap-1">
                  <Clock size={12} /> {new Date(item.watchedAt).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <Link href={`/watch/${item.episodeId}`} className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-xs font-bold transition-all">
                  Resume
                </Link>
                <button onClick={() => removeItem(item.episodeId)} className="p-2 text-gray-500 hover:text-red-500 transition-colors">
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
