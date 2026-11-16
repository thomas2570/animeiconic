"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { Bookmark, Trash2, Play, BookmarkX } from "lucide-react";
import { useModal } from "@/context/ModalContext";

export default function BookmarksPage() {
  const [bookmarks, setBookmarks] = useState<any[]>([]);
  const { confirm } = useModal();

  useEffect(() => {
    try {
      const stored = localStorage.getItem("bookmarks");
      if (stored) setBookmarks(JSON.parse(stored));
    } catch {}
  }, []);

  const removeBookmark = (animeId: string) => {
    const updated = bookmarks.filter((b) => b._id !== animeId);
    setBookmarks(updated);
    localStorage.setItem("bookmarks", JSON.stringify(updated));
  };

  const clearAll = async () => {
    const ok = await confirm({
      title: "Remove All Bookmarks",
      message: "Are you sure you want to remove all saved bookmarks from your list?",
      confirmText: "Remove All",
      cancelText: "Cancel",
      variant: "danger",
    });
    if (ok) {
      localStorage.removeItem("bookmarks");
      setBookmarks([]);
    }
  };

  return (
    <div className="min-h-screen py-4 sm:py-6 pb-20 px-3 sm:px-6 md:px-8 max-w-[1400px] mx-auto flex flex-col gap-5 sm:gap-8">
      <div className="flex items-center justify-between pb-3 border-b border-white/5">
        <div>
          <h1 className="text-xl sm:text-3xl font-black tracking-tight text-white uppercase border-l-3 border-[#00cc4c] pl-3">
            Bookmarks
          </h1>
          <p className="text-gray-400 text-xs pl-3 mt-0.5">{bookmarks.length} saved titles</p>
        </div>
        {bookmarks.length > 0 && (
          <button
            onClick={clearAll}
            className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-red-500 transition-colors bg-white/5 border border-white/10 px-3 py-1.5 rounded-xl cursor-pointer"
          >
            <Trash2 size={13} /> Clear All
          </button>
        )}
      </div>

      {bookmarks.length === 0 ? (
        <div className="py-16 text-center flex flex-col items-center gap-4">
          <BookmarkX size={48} className="text-gray-700" />
          <div>
            <p className="text-base sm:text-lg font-bold text-gray-400">No bookmarks yet</p>
            <p className="text-gray-600 text-xs mt-1">Click the bookmark icon on any anime to save it here.</p>
          </div>
          <Link
            href="/"
            className="bg-[#00cc4c] text-black px-5 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider transition-all"
          >
            Browse Anime
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3.5 md:gap-5">
          {bookmarks.map((anime) => (
            <div key={anime._id} className="group flex flex-col gap-1.5">
              <div className="aspect-[2/3] relative rounded-xl overflow-hidden bg-[#1e2027] border border-white/10">
                <Image
                  src={anime.poster || "https://images.unsplash.com/photo-1541562232579-512a21360020?q=80&w=400"}
                  alt={anime.title}
                  fill
                  className="object-cover group-hover:scale-108 transition-transform duration-500"
                  unoptimized
                />
                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2 p-3">
                  <Link
                    href={`/anime/${anime.slug}`}
                    className="bg-[#00cc4c] text-black text-[11px] font-black px-3 py-1.5 rounded-lg flex items-center gap-1 hover:bg-[#00b040] w-full justify-center uppercase tracking-wider"
                  >
                    <Play size={12} className="fill-black" /> View
                  </Link>
                  <button
                    onClick={() => removeBookmark(anime._id)}
                    className="text-[10px] text-red-400 hover:text-red-300 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 size={11} /> Remove
                  </button>
                </div>
              </div>
              <h3 className="font-bold text-xs truncate text-gray-200 group-hover:text-[#00cc4c] transition-colors">
                {anime.title}
              </h3>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
