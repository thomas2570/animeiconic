"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { Bookmark, Trash2, Play, BookmarkX } from "lucide-react";

export default function BookmarksPage() {
  const [bookmarks, setBookmarks] = useState<any[]>([]);

  useEffect(() => {
    const stored = localStorage.getItem("bookmarks");
    if (stored) setBookmarks(JSON.parse(stored));
  }, []);

  const removeBookmark = (animeId: string) => {
    const updated = bookmarks.filter(b => b._id !== animeId);
    setBookmarks(updated);
    localStorage.setItem("bookmarks", JSON.stringify(updated));
  };

  const clearAll = () => {
    if (confirm("Remove all bookmarks?")) {
      localStorage.removeItem("bookmarks");
      setBookmarks([]);
    }
  };

  return (
    <div className="min-h-screen pt-28 pb-20 px-4 md:px-8 max-w-[1400px] mx-auto flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-black tracking-tighter text-white uppercase border-l-4 border-red-600 pl-4">Bookmarks</h1>
          <p className="text-gray-400 text-sm pl-5 mt-1">{bookmarks.length} saved titles</p>
        </div>
        {bookmarks.length > 0 && (
          <button onClick={clearAll} className="flex items-center gap-2 text-sm text-gray-400 hover:text-red-500 transition-colors bg-white/5 border border-white/10 px-4 py-2 rounded-xl">
            <Trash2 size={16} /> Clear All
          </button>
        )}
      </div>

      {bookmarks.length === 0 ? (
        <div className="py-20 text-center flex flex-col items-center gap-6">
          <BookmarkX size={64} className="text-gray-700" />
          <div>
            <p className="text-xl font-bold text-gray-400">No bookmarks yet</p>
            <p className="text-gray-600 text-sm mt-2">Click the bookmark icon on any anime to save it here.</p>
          </div>
          <Link href="/" className="bg-red-600 hover:bg-red-700 text-white px-8 py-3 rounded-xl font-bold transition-all">
            Browse Anime
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6">
          {bookmarks.map((anime) => (
            <div key={anime._id} className="group flex flex-col gap-2">
              <div className="aspect-[2/3] relative rounded-xl overflow-hidden bg-white/5 border border-white/5">
                <Image src={anime.poster || "https://images.unsplash.com/photo-1541562232579-512a21360020?q=80&w=400"} alt={anime.title} fill className="object-cover group-hover:scale-110 transition-transform duration-500" unoptimized />
                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-3 p-4">
                  <Link href={`/anime/${anime.slug}`} className="bg-red-600 text-white text-xs font-bold px-4 py-2 rounded-lg flex items-center gap-1.5 hover:bg-red-700 w-full justify-center">
                    <Play size={12} className="fill-white" /> Watch
                  </Link>
                  <button onClick={() => removeBookmark(anime._id)} className="bg-white/10 text-white text-xs font-bold px-4 py-2 rounded-lg flex items-center gap-1.5 hover:bg-white/20 w-full justify-center">
                    <Bookmark size={12} /> Remove
                  </button>
                </div>
                <div className="absolute top-2 left-2 bg-red-600 text-[10px] font-black px-1.5 py-0.5 rounded uppercase">
                  {anime.status}
                </div>
              </div>
              <h3 className="font-bold text-xs text-gray-300 group-hover:text-white transition-colors line-clamp-2">{anime.title}</h3>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
