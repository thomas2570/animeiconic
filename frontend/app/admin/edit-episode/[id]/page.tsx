"use client";
import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import {
  ArrowLeft, Save, Loader2, Upload, X, PlayCircle,
  Globe, Type, AlignLeft, Clock, Eye, Film, CheckCircle2, Layers,
} from "lucide-react";
import Link from "next/link";
import api from "@/lib/api";
import { cn } from "@/lib/utils";
import { useModal } from "@/context/ModalContext";

export default function EditEpisode() {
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
  const [uploading, setUploading] = useState(false);
  const [previewMode, setPreviewMode] = useState<"thumbnail" | "video">("thumbnail");
  const [saved, setSaved] = useState(false);

  const [formData, setFormData] = useState({
    episodeNumber: "",
    title: "",
    videoId: "",
    thumbnail: "",
    thumbnailUrl: "", // external URL option
    description: "",
    duration: "",
  });
  const [animeName, setAnimeName] = useState("");
  const [animeSlug, setAnimeSlug] = useState("");
  // Extra video servers (beyond the primary videoId), one per line: Label|type|videoId
  const [extraSources, setExtraSources] = useState("");

  // ── Load episode data ─────────────────────────────────────────────────────
  useEffect(() => {
    const fetchEpisode = async () => {
      try {
        const { data } = await api.get(`/episodes/single/${id}`);
        setFormData({
          episodeNumber: data.episodeNumber?.toString() || "",
          title: data.title || "",
          videoId: data.videoId || "",
          thumbnail: data.thumbnail || "",
          thumbnailUrl: data.thumbnail || "",
          description: data.description || "",
          duration: data.duration || "",
        });
        // Prefill extra servers (everything except the primary source)
        const extras = Array.isArray(data.sources) ? data.sources.slice(1) : [];
        setExtraSources(
          extras
            .map((s: any) => [s.label || "Server", s.type || "iframe", s.videoId || ""].join("|"))
            .join("\n")
        );
        const { data: animeData } = await api.get(`/anime/id/${data.animeId}`);
        setAnimeName(animeData.title);
        setAnimeSlug(animeData.slug);
      } catch (error) {
        alert("Failed to load episode");
        router.push("/admin");
      } finally {
        setFetching(false);
      }
    };
    if (id) fetchEpisode();
  }, [id]);

  // ── Thumbnail upload ──────────────────────────────────────────────────────
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      alert("File too large. Max 5MB.");
      return;
    }
    if (!file.type.match(/image\/(jpeg|jpg|png)/)) {
      alert("Only JPG/PNG images are allowed.");
      return;
    }

    setUploading(true);
    const fd = new FormData();
    fd.append("image", file);
    try {
      const { data } = await api.post("/upload", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setFormData((prev) => ({ ...prev, thumbnail: data.url, thumbnailUrl: data.url }));
    } catch (error: any) {
      if (error.response?.status === 401) {
        alert("Upload failed: You must be logged in as admin.");
      } else {
        alert(`Upload failed: ${error.response?.data?.message || error.message}`);
      }
    } finally {
      setUploading(false);
    }
  };

  // ── Save ──────────────────────────────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      // Parse extra servers: each line "Label|type|videoId"
      const sources = extraSources
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [label, type, videoId] = line.split("|").map((s) => s.trim());
          return { label: label || "Server", type: type || "iframe", videoId: videoId || "" };
        })
        .filter((s) => s.videoId);

      await api.put(`/episodes/${id}`, {
        episodeNumber: parseInt(formData.episodeNumber),
        title: formData.title,
        videoId: formData.videoId,
        thumbnail: formData.thumbnail,
        description: formData.description,
        duration: formData.duration,
        sources: sources.length > 0 ? sources : undefined,
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (error: any) {
      alert(error.response?.data?.message || "Failed to update episode");
    } finally {
      setLoading(false);
    }
  };

  if (fetching) {
    return (
      <div className="h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 size={36} className="animate-spin text-red-600" />
          <p className="text-gray-400 text-sm">Loading episode data...</p>
        </div>
      </div>
    );
  }

  const embedUrl = formData.videoId
    ? `https://www.dailymotion.com/embed/video/${formData.videoId}?autoplay=0`
    : null;

  const thumbnailDisplay =
    formData.thumbnail ||
    "https://images.unsplash.com/photo-1578632738981-4330c00ce522?auto=format&fit=crop&q=80&w=800";

  return (
    <div className="min-h-screen p-4 md:p-8 max-w-6xl mx-auto flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Link
          href="/admin"
          className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors text-sm"
        >
          <ArrowLeft size={18} /> Back to Dashboard
        </Link>
        <div className="flex items-center gap-3">
          {animeSlug && (
            <Link
              href={`/anime/${animeSlug}`}
              target="_blank"
              className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-white border border-white/10 px-3 py-1.5 rounded-lg transition-all hover:bg-white/5"
            >
              <Eye size={13} /> View on Site
            </Link>
          )}
          <h1 className="text-xl font-black tracking-tighter text-white uppercase">
            Edit Episode
          </h1>
        </div>
      </div>

      {/* Anime badge */}
      {animeName && (
        <div className="bg-red-600/10 border border-red-600/30 rounded-xl px-5 py-3 flex items-center gap-3">
          <Film size={16} className="text-red-500" />
          <span className="text-gray-400 text-sm">Editing episode of:</span>
          <span className="text-white font-bold">{animeName}</span>
          <span className="ml-auto bg-red-600 text-white text-[10px] font-black px-2 py-0.5 rounded uppercase">
            Ep {formData.episodeNumber}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* ── Left: Preview Panel ────────────────────────────────────────────── */}
        <div className="lg:col-span-2 flex flex-col gap-4">
          <div className="bg-[#0f0f0f] border border-white/10 rounded-2xl overflow-hidden shadow-2xl">
            {/* Preview toggle */}
            <div className="flex border-b border-white/10">
              <button
                type="button"
                onClick={() => setPreviewMode("thumbnail")}
                className={cn(
                  "flex-1 py-3 text-xs font-bold transition-all flex items-center justify-center gap-1.5",
                  previewMode === "thumbnail"
                    ? "bg-red-600 text-white"
                    : "text-gray-400 hover:text-white"
                )}
              >
                <Upload size={12} /> Thumbnail
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode("video")}
                disabled={!embedUrl}
                className={cn(
                  "flex-1 py-3 text-xs font-bold transition-all flex items-center justify-center gap-1.5 disabled:opacity-40",
                  previewMode === "video"
                    ? "bg-red-600 text-white"
                    : "text-gray-400 hover:text-white"
                )}
              >
                <PlayCircle size={12} /> Video Preview
              </button>
            </div>

            {/* Preview content */}
            <div className="aspect-video relative bg-black">
              {previewMode === "thumbnail" ? (
                <>
                  <img
                    src={thumbnailDisplay}
                    alt="Thumbnail preview"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-3 right-3">
                    <p className="text-red-400 text-[10px] font-bold uppercase tracking-widest">
                      {animeName}
                    </p>
                    <p className="text-white font-bold text-sm line-clamp-2 leading-tight">
                      {formData.title || "Episode Title"}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="bg-red-600 text-white text-[9px] font-black px-1.5 py-0.5 rounded uppercase">
                        EP {formData.episodeNumber || "?"}
                      </span>
                      {formData.duration && (
                        <span className="text-gray-400 text-[10px]">
                          ⏱ {formData.duration}
                        </span>
                      )}
                    </div>
                  </div>
                </>
              ) : embedUrl ? (
                <iframe
                  src={embedUrl}
                  className="w-full h-full"
                  allowFullScreen
                  title="Episode Preview"
                />
              ) : (
                <div className="flex items-center justify-center h-full text-gray-600 text-sm">
                  Enter a Video ID to preview
                </div>
              )}
            </div>

            {/* Thumbnail upload area */}
            <div className="p-4 border-t border-white/10 flex flex-col gap-3">
              <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                Change Thumbnail
              </p>

              {/* Upload from file */}
              <label className="cursor-pointer border border-dashed border-white/15 rounded-xl p-3 flex items-center gap-3 hover:border-red-600 transition-all bg-white/5 group">
                <Upload
                  size={18}
                  className={cn(
                    "text-gray-400 group-hover:text-red-500 flex-shrink-0",
                    uploading && "animate-bounce text-red-500"
                  )}
                />
                <div className="flex flex-col">
                  <span className="text-sm font-bold text-gray-300 group-hover:text-white">
                    {uploading ? "Uploading..." : "Upload Image"}
                  </span>
                  <span className="text-[10px] text-gray-500">JPG, PNG · Max 5MB</span>
                </div>
                <input
                  type="file"
                  className="hidden"
                  accept="image/jpeg,image/jpg,image/png"
                  onChange={handleImageUpload}
                  disabled={uploading}
                />
              </label>

              {/* Or paste URL */}
              <div className="flex flex-col gap-1.5">
                <p className="text-[10px] text-gray-500 uppercase tracking-wider font-bold">
                  Or paste URL
                </p>
                <input
                  type="url"
                  placeholder="https://cdn.example.com/thumb.jpg"
                  value={formData.thumbnail}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, thumbnail: e.target.value }))
                  }
                  className="bg-white/5 border border-white/10 rounded-lg p-2.5 text-white text-xs focus:ring-2 focus:ring-red-600 outline-none w-full placeholder:text-gray-600"
                />
              </div>

              {/* Clear */}
              {formData.thumbnail && (
                <button
                  type="button"
                  onClick={() =>
                    setFormData((prev) => ({ ...prev, thumbnail: "", thumbnailUrl: "" }))
                  }
                  className="text-xs text-red-500 hover:text-red-400 flex items-center gap-1 transition-colors"
                >
                  <X size={12} /> Remove thumbnail
                </button>
              )}
            </div>
          </div>

          {/* Quick stats */}
          <div className="bg-[#0f0f0f] border border-white/10 rounded-2xl p-4 flex flex-col gap-3">
            <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">
              Episode Info
            </p>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Episode #</span>
              <span className="font-bold text-white">
                {formData.episodeNumber || "—"}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Duration</span>
              <span className="font-bold text-white">{formData.duration || "—"}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Video ID</span>
              <span className="font-mono text-xs text-gray-400 truncate ml-4">
                {formData.videoId || "—"}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Thumbnail</span>
              <span className={formData.thumbnail ? "text-green-500 font-bold" : "text-gray-600"}>
                {formData.thumbnail ? "✓ Set" : "None"}
              </span>
            </div>
          </div>
        </div>

        {/* ── Right: Edit Form ────────────────────────────────────────────────── */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-3 bg-[#0f0f0f] border border-white/10 rounded-2xl p-6 flex flex-col gap-6 shadow-2xl"
        >
          <h2 className="text-lg font-black text-white border-b border-white/10 pb-4">
            Episode Details
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {/* Episode Number */}
            <div className="flex flex-col gap-2">
              <label className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-2">
                <PlayCircle size={13} className="text-red-500" /> Episode Number
              </label>
              <input
                type="number"
                required
                min={1}
                value={formData.episodeNumber}
                onChange={(e) =>
                  setFormData({ ...formData, episodeNumber: e.target.value })
                }
                className="bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:ring-2 focus:ring-red-600 outline-none text-sm"
              />
            </div>

            {/* Duration */}
            <div className="flex flex-col gap-2">
              <label className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-2">
                <Clock size={13} className="text-red-500" /> Duration
              </label>
              <input
                type="text"
                placeholder="e.g. 24:35"
                value={formData.duration}
                onChange={(e) =>
                  setFormData({ ...formData, duration: e.target.value })
                }
                className="bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:ring-2 focus:ring-red-600 outline-none text-sm"
              />
            </div>

            {/* Title */}
            <div className="flex flex-col gap-2 sm:col-span-2">
              <label className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-2">
                <Type size={13} className="text-red-500" /> Episode Title
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Battle Through The Heavens Episode 12"
                value={formData.title}
                onChange={(e) =>
                  setFormData({ ...formData, title: e.target.value })
                }
                className="bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:ring-2 focus:ring-red-600 outline-none text-sm"
              />
            </div>

            {/* Video ID */}
            <div className="flex flex-col gap-2 sm:col-span-2">
              <label className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-2">
                <Globe size={13} className="text-red-500" /> Dailymotion Video ID
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="e.g. x9abc12"
                  value={formData.videoId}
                  onChange={(e) =>
                    setFormData({ ...formData, videoId: e.target.value })
                  }
                  className="bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:ring-2 focus:ring-red-600 outline-none text-sm w-full pr-28"
                />
                {formData.videoId && (
                  <a
                    href={`https://www.dailymotion.com/video/${formData.videoId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-red-400 hover:text-red-300 font-bold border border-red-600/30 px-2 py-1 rounded-md transition-colors"
                  >
                    Open ↗
                  </a>
                )}
              </div>
              <p className="text-[11px] text-gray-600">
                Found in the Dailymotion URL:&nbsp;
                <span className="font-mono text-gray-500">
                  dailymotion.com/video/<strong className="text-gray-300">x9abc12</strong>
                </span>
              </p>
            </div>

            {/* Extra Video Sources */}
            <div className="flex flex-col gap-2 sm:col-span-2">
              <label className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-2">
                <Layers size={13} className="text-red-500" /> Extra Video Sources (Optional)
              </label>
              <textarea
                rows={3}
                placeholder={`One per line — Label|type|videoId\nRumble|iframe|https://rumble.com/embed/xyz\nServer 2|dailymotion|x9abc12\nDirect MP4|video|https://cdn.example.com/ep.mp4`}
                value={extraSources}
                onChange={(e) => setExtraSources(e.target.value)}
                className="bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:ring-2 focus:ring-red-600 outline-none text-xs font-mono resize-none leading-relaxed"
              />
              <p className="text-[11px] text-gray-600">
                Shows as server tabs on the watch page (like Dailymotion + Rumble). Types: dailymotion | iframe | video
              </p>
            </div>

            {/* Description */}
            <div className="flex flex-col gap-2 sm:col-span-2">
              <label className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-2">
                <AlignLeft size={13} className="text-red-500" /> Episode Description
              </label>
              <textarea
                rows={5}
                placeholder="Write a short summary of what happens in this episode..."
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                className="bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:ring-2 focus:ring-red-600 outline-none text-sm resize-none leading-relaxed"
              />
              <div className="flex justify-between text-[10px] text-gray-600">
                <span>Shown on the episode & watch page</span>
                <span>{formData.description.length} / 500 chars</span>
              </div>
            </div>
          </div>

          {/* Save button */}
          <div className="flex items-center justify-between pt-2 border-t border-white/10">
            <Link
              href="/admin"
              className="text-sm text-gray-500 hover:text-white transition-colors"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={loading}
              className={cn(
                "flex items-center gap-2 px-10 py-3.5 rounded-xl font-black text-sm transition-all transform hover:scale-105 shadow-xl",
                saved
                  ? "bg-green-600 text-white shadow-green-600/30"
                  : "bg-red-600 hover:bg-red-700 disabled:bg-red-800 text-white shadow-red-600/20"
              )}
            >
              {loading ? (
                <><Loader2 className="animate-spin" size={18} /> Saving...</>
              ) : saved ? (
                <><CheckCircle2 size={18} /> Saved!</>
              ) : (
                <><Save size={18} /> Save Changes</>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
