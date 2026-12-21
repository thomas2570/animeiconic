"use client";
import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { ArrowLeft, Save, Loader2, Upload, X, Image as ImageIcon, Type, Calendar, Tags, AlignLeft, Sparkles, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import api from "@/lib/api";
import { cn } from "@/lib/utils";
import { useModal } from "@/context/ModalContext";

export default function EditAnime() {
  const { id } = useParams();
  const router = useRouter();
  const { alert } = useModal();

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
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [uploading, setUploading] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshed, setRefreshed] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    slug: "",
    description: "",
    poster: "",
    banner: "",
    genres: "",
    status: "Ongoing",
    releaseYear: new Date().getFullYear().toString(),
  });

  useEffect(() => {
    const fetchAnime = async () => {
      try {
        const { data } = await api.get(`/anime/id/${id}`);
        setFormData({
          title: data.title || "",
          slug: data.slug || "",
          description: data.description || "",
          poster: data.poster || "",
          banner: data.banner || "",
          genres: Array.isArray(data.genres) ? data.genres.join(", ") : "",
          status: data.status || "Ongoing",
          releaseYear: data.releaseYear?.toString() || new Date().getFullYear().toString(),
        });
      } catch (error) {
        alert("Failed to load anime");
        router.push("/admin");
      } finally {
        setFetching(false);
      }
    };
    if (id) fetchAnime();
  }, [id]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, field: 'poster' | 'banner') => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      alert("File too large. Maximum size is 5MB.");
      return;
    }
    if (!file.type.match(/image\/(jpeg|jpg|png)/)) {
      alert("Only JPG and PNG images are allowed.");
      return;
    }

    setUploading(field);
    const fd = new FormData();
    fd.append('image', file);
    try {
      const { data } = await api.post('/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setFormData(prev => ({ ...prev, [field]: data.url }));
    } catch (error: any) {
      if (error.response?.status === 401) {
        alert("Upload failed: You must be logged in as admin to upload images.");
      } else {
        alert(`Upload failed: ${error.response?.data?.message || error.message}`);
      }
    } finally {
      setUploading(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.put(`/anime/${id}`, {
        ...formData,
        genres: formData.genres.split(',').map(g => g.trim()).filter(Boolean),
        releaseYear: parseInt(formData.releaseYear),
      });
      alert("Anime updated successfully!");
      router.push('/admin');
    } catch (error: any) {
      alert(error.response?.data?.message || "Failed to update anime");
    } finally {
      setLoading(false);
    }
  };

  if (fetching) return <div className="h-screen flex items-center justify-center text-white">Loading...</div>;

  return (
    <div className="min-h-screen p-4 md:p-8 max-w-4xl mx-auto flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <Link href="/admin" className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors">
          <ArrowLeft size={20} /> Back to Dashboard
        </Link>
        <h1 className="text-2xl font-black tracking-tighter text-white uppercase">Edit Anime</h1>
      </div>

      <form onSubmit={handleSubmit} className="bg-[#0f0f0f] border border-white/10 rounded-2xl p-8 flex flex-col gap-8 shadow-2xl">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Title */}
          <div className="flex flex-col gap-2 col-span-2">
            <label className="text-sm font-bold text-gray-400 flex items-center gap-2"><Type size={16} className="text-red-500" /> Anime Title</label>
            <input type="text" required value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:ring-2 focus:ring-red-600 outline-none" />
          </div>

          {/* Slug */}
          <div className="flex flex-col gap-2">
            <label className="text-sm font-bold text-gray-400">URL Slug</label>
            <input type="text" value={formData.slug}
              onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
              className="bg-white/5 border border-white/10 rounded-xl p-3 text-gray-400 focus:ring-2 focus:ring-red-600 outline-none" />
          </div>

          {/* Release Year */}
          <div className="flex flex-col gap-2">
            <label className="text-sm font-bold text-gray-400 flex items-center gap-2"><Calendar size={16} className="text-red-500" /> Release Year</label>
            <input type="number" value={formData.releaseYear}
              onChange={(e) => setFormData({ ...formData, releaseYear: e.target.value })}
              className="bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:ring-2 focus:ring-red-600 outline-none" />
          </div>

          {/* Poster */}
          <div className="flex flex-col gap-2">
            <label className="text-sm font-bold text-gray-400 flex items-center gap-2"><ImageIcon size={16} className="text-red-500" /> Poster Image</label>
            {formData.poster ? (
              <div className="relative w-24 h-32 rounded-xl overflow-hidden border border-white/10 group">
                <img src={formData.poster} alt="Poster" className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-2 transition-opacity">
                  <label className="cursor-pointer bg-white/20 p-2 rounded-lg hover:bg-white/40">
                    <Upload size={14} />
                    <input type="file" className="hidden" accept="image/*" onChange={(e) => handleImageUpload(e, 'poster')} />
                  </label>
                  <button type="button" onClick={() => setFormData({ ...formData, poster: "" })} className="bg-red-600/80 p-2 rounded-lg hover:bg-red-600">
                    <X size={14} />
                  </button>
                </div>
              </div>
            ) : (
              <label className="cursor-pointer border-2 border-dashed border-white/10 rounded-xl p-6 flex flex-col items-center gap-2 hover:border-red-600 transition-all bg-white/5 group">
                <Upload size={20} className={cn("text-gray-400 group-hover:text-red-500", uploading === 'poster' && "animate-bounce")} />
                <span className="text-sm text-gray-400">{uploading === 'poster' ? "Uploading..." : "Click to Upload Poster"}</span>
                <input type="file" className="hidden" accept="image/*" onChange={(e) => handleImageUpload(e, 'poster')} />
              </label>
            )}
          </div>

          {/* Banner */}
          <div className="flex flex-col gap-2">
            <label className="text-sm font-bold text-gray-400 flex items-center gap-2"><ImageIcon size={16} className="text-red-500" /> Wide Banner</label>
            {formData.banner ? (
              <div className="relative w-full h-32 rounded-xl overflow-hidden border border-white/10 group">
                <img src={formData.banner} alt="Banner" className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-2 transition-opacity">
                  <label className="cursor-pointer bg-white/20 p-2 rounded-lg hover:bg-white/40">
                    <Upload size={14} />
                    <input type="file" className="hidden" accept="image/*" onChange={(e) => handleImageUpload(e, 'banner')} />
                  </label>
                  <button type="button" onClick={() => setFormData({ ...formData, banner: "" })} className="bg-red-600/80 p-2 rounded-lg hover:bg-red-600">
                    <X size={14} />
                  </button>
                </div>
              </div>
            ) : (
              <label className="cursor-pointer border-2 border-dashed border-white/10 rounded-xl p-6 flex flex-col items-center gap-2 hover:border-red-600 transition-all bg-white/5 group">
                <Upload size={20} className={cn("text-gray-400 group-hover:text-red-500", uploading === 'banner' && "animate-bounce")} />
                <span className="text-sm text-gray-400">{uploading === 'banner' ? "Uploading..." : "Click to Upload Banner"}</span>
                <input type="file" className="hidden" accept="image/*" onChange={(e) => handleImageUpload(e, 'banner')} />
              </label>
            )}
          </div>

          {/* Status */}
          <div className="flex flex-col gap-2">
            <label className="text-sm font-bold text-gray-400">Status</label>
            <select value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value })}
              className="bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:ring-2 focus:ring-red-600 outline-none">
              <option value="Ongoing" className="bg-black">Ongoing</option>
              <option value="Completed" className="bg-black">Completed</option>
            </select>
          </div>

          {/* Genres */}
          <div className="flex flex-col gap-2">
            <label className="text-sm font-bold text-gray-400 flex items-center gap-2"><Tags size={16} className="text-red-500" /> Genres (comma separated)</label>
            <input type="text" placeholder="Action, Magic, Cultivation" value={formData.genres}
              onChange={(e) => setFormData({ ...formData, genres: e.target.value })}
              className="bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:ring-2 focus:ring-red-600 outline-none" />
          </div>

          {/* Description */}
          <div className="flex flex-col gap-2 col-span-2">
            <label className="text-sm font-bold text-gray-400 flex items-center gap-2"><AlignLeft size={16} className="text-red-500" /> Description</label>
            <textarea rows={4} value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:ring-2 focus:ring-red-600 outline-none resize-none" />
          </div>
        </div>

        <div className="flex items-center justify-between pt-4 border-t border-white/10 flex-wrap gap-3">
          {/* Refresh metadata button */}
          <button
            type="button"
            disabled={refreshing}
            onClick={async () => {
              setRefreshing(true);
              try {
                const { data } = await api.post(`/anime/${id}/fetch-metadata`);
                setFormData(prev => ({
                  ...prev,
                  description: data.anime?.description || prev.description,
                  genres: (data.anime?.genres || []).join(', ') || prev.genres,
                  poster: data.anime?.poster || prev.poster,
                  banner: data.anime?.banner || prev.banner,
                  releaseYear: data.anime?.releaseYear?.toString() || prev.releaseYear,
                }));
                setRefreshed(true);
                setTimeout(() => setRefreshed(false), 3000);
              } catch (err: any) {
                alert("Metadata fetch failed: " + (err.response?.data?.message || err.message));
              } finally {
                setRefreshing(false);
              }
            }}
            className={cn(
              "flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm border transition-all",
              refreshed
                ? "bg-green-600/20 border-green-600/40 text-green-400"
                : "bg-white/5 border-white/10 text-gray-300 hover:bg-purple-600/20 hover:border-purple-600/40 hover:text-purple-300"
            )}
          >
            {refreshing ? <Loader2 size={16} className="animate-spin" /> : refreshed ? <CheckCircle2 size={16} /> : <Sparkles size={16} />}
            {refreshing ? "Fetching from AniList..." : refreshed ? "Metadata Updated!" : "Auto-Fill from AniList"}
          </button>

          {/* Save button */}
          <button type="submit" disabled={loading}
            className="bg-red-600 hover:bg-red-700 disabled:bg-red-800 text-white px-12 py-4 rounded-xl font-black flex items-center gap-2 transition-all transform hover:scale-105 shadow-xl shadow-red-600/20">
            {loading ? <Loader2 className="animate-spin" /> : <Save />} {loading ? "Saving..." : "SAVE CHANGES"}
          </button>
        </div>
      </form>
    </div>
  );
}
