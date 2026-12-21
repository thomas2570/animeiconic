"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Save, Loader2, Image as ImageIcon, Type, Calendar, Tags, AlignLeft, Upload, X } from "lucide-react";
import Link from "next/link";
import api from "@/lib/api";
import { cn } from "@/lib/utils";
import { useModal } from "@/context/ModalContext";

export default function AddAnime() {
  const [loading, setLoading] = useState(false);
  const { alert } = useModal();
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
  const [uploading, setUploading] = useState<string | null>(null);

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

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const title = e.target.value;
    const slug = title.toLowerCase().replace(/ /g, '-').replace(/[^\w-]/g, '');
    setFormData({ ...formData, title, slug });
  };
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, field: 'poster' | 'banner') => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Client-side validation
    if (file.size > 5 * 1024 * 1024) {
      alert("File too large. Maximum size is 5MB.");
      return;
    }
    if (!file.type.match(/image\/(jpeg|jpg|png)/)) {
      alert("Only JPG and PNG images are allowed.");
      return;
    }

    setUploading(field);
    const formDataObj = new FormData();
    formDataObj.append('image', file);

    try {
      const { data } = await api.post('/upload', formDataObj, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setFormData(prev => ({ ...prev, [field]: data.url }));
    } catch (error: any) {
      const msg = error.response?.data?.message || error.message || "Upload failed";
      if (error.response?.status === 401) {
        alert("Upload failed: You must be logged in as admin to upload images.");
      } else {
        alert(`Upload failed: ${msg}`);
      }
    } finally {
      setUploading(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/anime', {
        ...formData,
        genres: formData.genres.split(',').map(g => g.trim()),
        releaseYear: parseInt(formData.releaseYear)
      });
      router.push('/admin');
    } catch (error: any) {
      alert(error.response?.data?.message || "Failed to add anime");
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
        <h1 className="text-2xl font-black tracking-tighter text-white uppercase">Add New Anime</h1>
      </div>

      <form onSubmit={handleSubmit} className="bg-[#0f0f0f] border border-white/10 rounded-2xl p-8 flex flex-col gap-8 shadow-2xl">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Title */}
          <div className="flex flex-col gap-2 col-span-2">
            <label className="text-sm font-bold text-gray-400 flex items-center gap-2">
              <Type size={16} className="text-red-500" /> Anime Title
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Soul Land"
              value={formData.title}
              onChange={handleTitleChange}
              className="bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:ring-2 focus:ring-red-600 outline-none"
            />
          </div>

          {/* Slug */}
          <div className="flex flex-col gap-2">
            <label className="text-sm font-bold text-gray-400">URL Slug (Auto-generated)</label>
            <input
              type="text"
              required
              placeholder="soul-land"
              value={formData.slug}
              onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
              className="bg-white/5 border border-white/10 rounded-xl p-3 text-gray-400 focus:ring-2 focus:ring-red-600 outline-none"
            />
          </div>

          {/* Release Year */}
          <div className="flex flex-col gap-2">
            <label className="text-sm font-bold text-gray-400 flex items-center gap-2">
              <Calendar size={16} className="text-red-500" /> Release Year
            </label>
            <input
              type="number"
              required
              value={formData.releaseYear}
              onChange={(e) => setFormData({ ...formData, releaseYear: e.target.value })}
              className="bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:ring-2 focus:ring-red-600 outline-none"
            />
          </div>

          {/* Poster URL */}
          <div className="flex flex-col gap-2">
            <label className="text-sm font-bold text-gray-400 flex items-center gap-2">
              <ImageIcon size={16} className="text-red-500" /> Poster Image
            </label>
            <div className="flex items-center gap-4">
              {formData.poster ? (
                <div className="relative w-20 h-28 rounded-lg overflow-hidden border border-white/10">
                  <img src={formData.poster} alt="Poster" className="w-full h-full object-cover" />
                  <button 
                    onClick={() => setFormData({ ...formData, poster: "" })}
                    className="absolute top-1 right-1 bg-black/60 rounded-full p-1 text-white hover:bg-red-600 transition-colors"
                  >
                    <X size={12} />
                  </button>
                </div>
              ) : (
                <label className="flex-1 cursor-pointer border-2 border-dashed border-white/10 rounded-xl p-8 flex flex-col items-center justify-center gap-2 hover:border-red-600 transition-all bg-white/5 group">
                  <Upload size={24} className={cn("text-gray-400 group-hover:text-red-500", uploading === 'poster' && "animate-bounce")} />
                  <span className="text-sm font-bold text-gray-400 group-hover:text-white">
                    {uploading === 'poster' ? "Uploading..." : "Click to Upload Poster"}
                  </span>
                  <input type="file" className="hidden" accept="image/*" onChange={(e) => handleImageUpload(e, 'poster')} />
                </label>
              )}
            </div>
          </div>

          {/* Banner URL */}
          <div className="flex flex-col gap-2">
            <label className="text-sm font-bold text-gray-400 flex items-center gap-2">
              <ImageIcon size={16} className="text-red-500" /> Wide Banner
            </label>
            <div className="flex items-center gap-4">
              {formData.banner ? (
                <div className="relative w-full h-28 rounded-lg overflow-hidden border border-white/10">
                  <img src={formData.banner} alt="Banner" className="w-full h-full object-cover" />
                  <button 
                    onClick={() => setFormData({ ...formData, banner: "" })}
                    className="absolute top-2 right-2 bg-black/60 rounded-full p-1 text-white hover:bg-red-600 transition-colors"
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <label className="flex-1 cursor-pointer border-2 border-dashed border-white/10 rounded-xl p-8 flex flex-col items-center justify-center gap-2 hover:border-red-600 transition-all bg-white/5 group">
                  <Upload size={24} className={cn("text-gray-400 group-hover:text-red-500", uploading === 'banner' && "animate-bounce")} />
                  <span className="text-sm font-bold text-gray-400 group-hover:text-white">
                    {uploading === 'banner' ? "Uploading..." : "Click to Upload Banner (16:9)"}
                  </span>
                  <input type="file" className="hidden" accept="image/*" onChange={(e) => handleImageUpload(e, 'banner')} />
                </label>
              )}
            </div>
          </div>

          {/* Status */}
          <div className="flex flex-col gap-2">
            <label className="text-sm font-bold text-gray-400">Status</label>
            <select
              value={formData.status}
              onChange={(e) => setFormData({ ...formData, status: e.target.value })}
              className="bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:ring-2 focus:ring-red-600 outline-none"
            >
              <option value="Ongoing" className="bg-black">Ongoing</option>
              <option value="Completed" className="bg-black">Completed</option>
            </select>
          </div>

          {/* Genres */}
          <div className="flex flex-col gap-2">
            <label className="text-sm font-bold text-gray-400 flex items-center gap-2">
              <Tags size={16} className="text-red-500" /> Genres (Comma separated)
            </label>
            <input
              type="text"
              placeholder="Action, Magic, Cultivation"
              value={formData.genres}
              onChange={(e) => setFormData({ ...formData, genres: e.target.value })}
              className="bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:ring-2 focus:ring-red-600 outline-none"
            />
          </div>

          {/* Description */}
          <div className="flex flex-col gap-2 col-span-2">
            <label className="text-sm font-bold text-gray-400 flex items-center gap-2">
              <AlignLeft size={16} className="text-red-500" /> Description
            </label>
            <textarea
              required
              rows={4}
              placeholder="Short summary of the anime..."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:ring-2 focus:ring-red-600 outline-none resize-none"
            />
          </div>
        </div>

        <div className="flex justify-end pt-4">
          <button
            type="submit"
            disabled={loading}
            className="bg-red-600 hover:bg-red-700 disabled:bg-red-800 text-white px-12 py-4 rounded-xl font-black flex items-center gap-2 transition-all transform hover:scale-105 shadow-xl shadow-red-600/20"
          >
            {loading ? <Loader2 className="animate-spin" /> : <Save />} {loading ? "Adding..." : "SAVE ANIME"}
          </button>
        </div>
      </form>
    </div>
  );
}
