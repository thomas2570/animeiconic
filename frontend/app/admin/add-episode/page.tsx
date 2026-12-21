"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Save, Loader2, PlayCircle, Globe, Type, Upload, X, Layers } from "lucide-react";
import Link from "next/link";
import api from "@/lib/api";
import { cn } from "@/lib/utils";
import { useModal } from "@/context/ModalContext";

export default function AddEpisode() {
  const [animeList, setAnimeList] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetchingAnime, setFetchingAnime] = useState(true);
  const { alert } = useModal();
  
  const [formData, setFormData] = useState({
    animeId: "",
    episodeNumber: "",
    title: "",
    videoId: "",
    thumbnail: "",
    duration: ""
  });
  // Extra video servers, one per line: Label|type|videoId
  const [extraSources, setExtraSources] = useState("");
  const [uploading, setUploading] = useState(false);

  const router = useRouter();

  useEffect(() => {
    try {
      const stored = localStorage.getItem("user");
      if (!stored) {
        router.push("/login");
        return;
      }
      const user = JSON.parse(stored);
      const adminEmail = process.env.NEXT_PUBLIC_ADMIN_EMAIL?.toLowerCase().trim();
      if (user.role !== "admin" || (adminEmail && user.email?.toLowerCase().trim() !== adminEmail)) {
        router.push("/");
        return;
      }
    } catch {
      router.push("/login");
    }
  }, [router]);

  useEffect(() => {
    const fetchAnime = async () => {
      try {
        const { data } = await api.get('/anime');
        setAnimeList(data.animeList || []);
      } catch (error) {
        console.error("Error fetching anime:", error);
      } finally {
        setFetchingAnime(false);
      }
    };
    fetchAnime();
  }, []);
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    const formDataObj = new FormData();
    formDataObj.append('image', file);

    try {
      const { data } = await api.post('/upload', formDataObj, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setFormData(prev => ({ ...prev, thumbnail: data.url }));
    } catch (error) {
      alert("Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      // Parse extra sources: each line "Label|type|videoId"
      const sources = extraSources
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [label, type, videoId] = line.split("|").map((s) => s.trim());
          return { label: label || "Server", type: type || "iframe", videoId: videoId || "" };
        })
        .filter((s) => s.videoId);

      await api.post('/episodes/add', {
        ...formData,
        episodeNumber: parseInt(formData.episodeNumber),
        sources: sources.length > 0 ? sources : undefined
      });
      router.push('/admin');
    } catch (error: any) {
      alert(error.response?.data?.message || "Failed to add episode");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen p-4 md:p-8 max-w-4xl mx-auto flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <Link href="/admin" className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors">
          <ArrowLeft size={20} /> Back to Dashboard
        </Link>
        <h1 className="text-2xl font-black tracking-tighter text-white uppercase">Add New Episode</h1>
      </div>

      <form onSubmit={handleSubmit} className="bg-[#0f0f0f] border border-white/10 rounded-2xl p-8 flex flex-col gap-8 shadow-2xl">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Anime Selection */}
          <div className="flex flex-col gap-2">
            <label className="text-sm font-bold text-gray-400 flex items-center gap-2">
              <Database size={16} className="text-red-500" /> Select Anime
            </label>
            <select
              required
              value={formData.animeId}
              onChange={(e) => setFormData({ ...formData, animeId: e.target.value })}
              className="bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:ring-2 focus:ring-red-600 outline-none appearance-none"
            >
              <option value="" disabled className="bg-black">Choose an anime...</option>
              {animeList.map((anime) => (
                <option key={anime._id} value={anime._id} className="bg-black">{anime.title}</option>
              ))}
            </select>
            {fetchingAnime && <span className="text-[10px] text-red-500 animate-pulse">Loading anime list...</span>}
          </div>

          {/* Episode Number */}
          <div className="flex flex-col gap-2">
            <label className="text-sm font-bold text-gray-400 flex items-center gap-2">
              <PlayCircle size={16} className="text-red-500" /> Episode Number
            </label>
            <input
              type="number"
              required
              placeholder="e.g. 1"
              value={formData.episodeNumber}
              onChange={(e) => setFormData({ ...formData, episodeNumber: e.target.value })}
              className="bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:ring-2 focus:ring-red-600 outline-none"
            />
          </div>

          {/* Title */}
          <div className="flex flex-col gap-2 col-span-2">
            <label className="text-sm font-bold text-gray-400 flex items-center gap-2">
              <Type size={16} className="text-red-500" /> Episode Title (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g. The Beginning of a Legend"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:ring-2 focus:ring-red-600 outline-none"
            />
          </div>

          {/* Video ID / URL */}
          <div className="flex flex-col gap-2 col-span-2">
            <label className="text-sm font-bold text-gray-400 flex items-center gap-2">
              <Globe size={16} className="text-red-500" /> Video ID / URL / Iframe
            </label>
            <textarea
              required
              placeholder="Dailymotion ID, MP4 URL, or Iframe code"
              rows={3}
              value={formData.videoId}
              onChange={(e) => setFormData({ ...formData, videoId: e.target.value })}
              className="bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:ring-2 focus:ring-red-600 outline-none resize-none"
            />
            <p className="text-[10px] text-gray-500">Supports Dailymotion Video IDs, direct MP4 URLs, and Iframe snippets.</p>
          </div>

          {/* Extra Video Sources */}
          <div className="flex flex-col gap-2 col-span-2">
            <label className="text-sm font-bold text-gray-400 flex items-center gap-2">
              <Layers size={16} className="text-red-500" /> Extra Video Sources (Optional)
            </label>
            <textarea
              rows={3}
              placeholder={`One per line — Label|type|videoId\nRumble|iframe|https://rumble.com/embed/xyz\nServer 2|dailymotion|x9abc12\nDirect MP4|video|https://cdn.example.com/ep.mp4`}
              value={extraSources}
              onChange={(e) => setExtraSources(e.target.value)}
              className="bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:ring-2 focus:ring-red-600 outline-none resize-none font-mono text-xs"
            />
            <p className="text-[10px] text-gray-500">Shows as server tabs on the watch page (like Dailymotion + Rumble). Types: dailymotion | iframe | video</p>
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-sm font-bold text-gray-400">Episode Thumbnail</label>
            <div className="flex items-center gap-4">
              {formData.thumbnail ? (
                <div className="relative w-40 aspect-video rounded-lg overflow-hidden border border-white/10">
                  <img src={formData.thumbnail} alt="Thumbnail" className="w-full h-full object-cover" />
                  <button 
                    onClick={() => setFormData({ ...formData, thumbnail: "" })}
                    className="absolute top-2 right-2 bg-black/60 rounded-full p-1 text-white hover:bg-red-600 transition-colors"
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <label className="flex-1 cursor-pointer border-2 border-dashed border-white/10 rounded-xl p-6 flex flex-col items-center justify-center gap-2 hover:border-red-600 transition-all bg-white/5 group">
                  <Upload size={24} className={cn("text-gray-400 group-hover:text-red-500", uploading && "animate-bounce")} />
                  <span className="text-sm font-bold text-gray-400 group-hover:text-white">
                    {uploading ? "Uploading..." : "Click to Upload Thumbnail"}
                  </span>
                  <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} />
                </label>
              )}
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-sm font-bold text-gray-400">Duration (Optional)</label>
            <input
              type="text"
              placeholder="e.g. 24:00"
              value={formData.duration}
              onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
              className="bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:ring-2 focus:ring-red-600 outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end pt-4">
          <button
            type="submit"
            disabled={loading}
            className="bg-red-600 hover:bg-red-700 disabled:bg-red-800 text-white px-12 py-4 rounded-xl font-black flex items-center gap-2 transition-all transform hover:scale-105 shadow-xl shadow-red-600/20"
          >
            {loading ? <Loader2 className="animate-spin" /> : <Save />} {loading ? "Adding..." : "SAVE EPISODE"}
          </button>
        </div>
      </form>
    </div>
  );
}

// Simple icons for the labels inside this file's context
function Database({ size, className }: any) { return <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5V19A9 3 0 0 0 21 19V5"/><path d="M3 12A9 3 0 0 0 21 12"/></svg>; }
