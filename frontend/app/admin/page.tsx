"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Search, Edit, Trash2, Video, Database, RefreshCw, Loader2, Image as ImageIcon } from "lucide-react";
import api from "@/lib/api";
import { cn } from "@/lib/utils";

export default function AdminDashboard() {
  const [animeList, setAnimeList] = useState<any[]>([]);
  const [episodeList, setEpisodeList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'anime' | 'episodes'>('anime');
  const [syncing, setSyncing] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    fetchAnime();
  }, []);

  useEffect(() => {
    if (activeTab === 'episodes') fetchEpisodes();
  }, [activeTab]);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const { data } = await api.post('/sync');
      const { added, skipped, errors } = data.result || {};
      alert(`✅ Sync complete!\n\nAdded: ${added} new episode(s)\nSkipped: ${skipped} (already exist)\nErrors: ${errors}`);
      await fetchAnime();
      if (activeTab === 'episodes') await fetchEpisodes();
    } catch (error: any) {
      alert(`Sync failed: ${error.response?.data?.message || error.message}`);
    } finally {
      setSyncing(false);
    }
  };

  const fetchAnime = async () => {
    try {
      const { data } = await api.get('/anime?limit=100');
      setAnimeList(data.animeList || []);
    } catch (error) {
      console.error("Error fetching anime:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchEpisodes = async () => {
    try {
      // Fetch episodes for all anime
      const episodes: any[] = [];
      for (const anime of animeList) {
        const { data } = await api.get(`/episodes/${anime._id}`);
        episodes.push(...data.map((ep: any) => ({ ...ep, animeName: anime.title, animePoster: anime.poster })));
      }
      setEpisodeList(episodes);
    } catch (error) {
      console.error("Error fetching episodes:", error);
    }
  };

  const handleDeleteAnime = async (id: string, title: string) => {
    if (!confirm(`Delete "${title}" and ALL its episodes? This cannot be undone.`)) return;
    setDeleting(id);
    try {
      await api.delete(`/anime/${id}`);
      setAnimeList(prev => prev.filter(a => a._id !== id));
    } catch {
      alert("Failed to delete anime");
    } finally {
      setDeleting(null);
    }
  };

  const handleDeleteEpisode = async (id: string, epNum: number) => {
    if (!confirm(`Delete Episode ${epNum}? This cannot be undone.`)) return;
    setDeleting(id);
    try {
      await api.delete(`/episodes/${id}`);
      setEpisodeList(prev => prev.filter(e => e._id !== id));
    } catch {
      alert("Failed to delete episode");
    } finally {
      setDeleting(null);
    }
  };

  const filteredAnime = animeList.filter(a => a.title?.toLowerCase().includes(searchTerm.toLowerCase()));
  const filteredEpisodes = episodeList.filter(e =>
    e.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    e.animeName?.toLowerCase().includes(searchTerm.toLowerCase())
  );
  const totalEpisodes = episodeList.length;

  return (
    <div className="flex flex-col gap-8 p-4 md:p-8 max-w-7xl mx-auto min-h-screen">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tighter text-white uppercase">Admin Control Panel</h1>
          <p className="text-gray-400 text-sm">Manage your Anime Iconic content library</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="bg-[#0f0f0f] border border-white/10 rounded-xl p-1 flex">
            <button onClick={() => setActiveTab('anime')}
              className={cn("px-6 py-2 rounded-lg text-sm font-bold transition-all",
                activeTab === 'anime' ? "bg-red-600 text-white shadow-lg" : "text-gray-400 hover:text-white")}>
              Anime
            </button>
            <button onClick={() => setActiveTab('episodes')}
              className={cn("px-6 py-2 rounded-lg text-sm font-bold transition-all",
                activeTab === 'episodes' ? "bg-red-600 text-white shadow-lg" : "text-gray-400 hover:text-white")}>
              Episodes
            </button>
          </div>
          <Link href={activeTab === 'anime' ? "/admin/add-anime" : "/admin/add-episode"}
            className="bg-red-600 hover:bg-red-700 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 transition-all shadow-xl shadow-red-600/20">
            <Plus size={20} /> Add {activeTab === 'anime' ? "Anime" : "Episode"}
          </Link>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-[#0f0f0f] border border-white/10 p-5 rounded-2xl flex flex-col gap-1">
          <Database className="text-red-500 mb-1" size={20} />
          <span className="text-gray-400 text-xs">Total Anime</span>
          <span className="text-3xl font-black">{animeList.length}</span>
        </div>
        <div className="bg-[#0f0f0f] border border-white/10 p-5 rounded-2xl flex flex-col gap-1">
          <Video className="text-blue-500 mb-1" size={20} />
          <span className="text-gray-400 text-xs">Total Episodes</span>
          <span className="text-3xl font-black">{totalEpisodes || episodeList.length}</span>
        </div>
        <div className="bg-[#0f0f0f] border border-white/10 p-5 rounded-2xl col-span-2 flex items-center justify-between">
          <div>
            <p className="text-gray-400 text-xs mb-1">Auto-Sync Status</p>
            <p className="text-green-500 font-bold text-sm">✅ Every 1 minute</p>
          </div>
          <button onClick={handleSync} disabled={syncing}
            className="flex items-center gap-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 px-4 py-2 rounded-lg transition-all disabled:opacity-60">
            {syncing ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
            {syncing ? "Syncing..." : "Sync Now"}
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-[#0f0f0f] border border-white/10 rounded-2xl overflow-hidden">
        {/* Search bar */}
        <div className="p-5 border-b border-white/10 flex items-center justify-between gap-4">
          <h2 className="text-lg font-bold">{activeTab === 'anime' ? 'Anime Library' : 'Episode Library'}</h2>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input type="text" placeholder="Search..." value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="bg-white/5 border border-white/10 rounded-xl py-2 pl-9 pr-4 text-sm w-56 focus:outline-none focus:ring-2 focus:ring-red-600" />
          </div>
        </div>

        {activeTab === 'anime' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="text-gray-400 text-xs uppercase tracking-widest border-b border-white/5">
                  <th className="px-6 py-4">Title</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Year</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredAnime.map((anime) => (
                  <tr key={anime._id} className="hover:bg-white/5 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-14 relative rounded overflow-hidden flex-shrink-0 bg-white/5">
                          {anime.poster ? (
                            <img src={anime.poster} className="object-cover w-full h-full" alt="" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center"><ImageIcon size={14} className="text-gray-600" /></div>
                          )}
                        </div>
                        <span className="font-bold text-sm">{anime.title}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={cn("px-2 py-1 rounded text-[10px] font-bold uppercase",
                        anime.status === 'Ongoing' ? "bg-green-600/20 text-green-500" : "bg-blue-600/20 text-blue-500")}>
                        {anime.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-400">{anime.releaseYear || "—"}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3 justify-end">
                        <button onClick={() => router.push(`/admin/edit-anime/${anime._id}`)}
                          className="p-2 text-gray-400 hover:text-white hover:bg-white/10 rounded-lg transition-all" title="Edit">
                          <Edit size={16} />
                        </button>
                        <button onClick={() => handleDeleteAnime(anime._id, anime.title)} disabled={deleting === anime._id}
                          className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all" title="Delete">
                          {deleting === anime._id ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredAnime.length === 0 && (
                  <tr><td colSpan={4} className="px-6 py-12 text-center text-gray-500">No anime found. Click "Sync Now" to import from Dailymotion.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="text-gray-400 text-xs uppercase tracking-widest border-b border-white/5">
                  <th className="px-6 py-4">Thumbnail</th>
                  <th className="px-6 py-4">Anime / Title</th>
                  <th className="px-6 py-4">Ep #</th>
                  <th className="px-6 py-4">Description</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredEpisodes.map((ep) => (
                  <tr key={ep._id} className="hover:bg-white/5 transition-colors">
                    <td className="px-6 py-4">
                      <div className="w-20 aspect-video rounded overflow-hidden bg-white/5 flex-shrink-0">
                        {ep.thumbnail ? (
                          <img src={ep.thumbnail} className="object-cover w-full h-full" alt="" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center"><Video size={14} className="text-gray-600" /></div>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm font-bold max-w-[200px]">
                      <p className="truncate">{ep.animeName}</p>
                      <p className="text-xs text-gray-500 truncate font-normal mt-0.5">{ep.title}</p>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-300">Ep {ep.episodeNumber}</td>
                    <td className="px-6 py-4 text-xs text-gray-500 max-w-[180px]">
                      {ep.description
                        ? <span className="line-clamp-2 text-gray-400">{ep.description}</span>
                        : <span className="italic text-gray-600">No description</span>
                      }
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3 justify-end">
                        <button onClick={() => router.push(`/admin/edit-episode/${ep._id}`)}
                          className="p-2 text-gray-400 hover:text-white hover:bg-white/10 rounded-lg transition-all" title="Edit">
                          <Edit size={16} />
                        </button>
                        <button onClick={() => handleDeleteEpisode(ep._id, ep.episodeNumber)} disabled={deleting === ep._id}
                          className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all" title="Delete">
                          {deleting === ep._id ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredEpisodes.length === 0 && (
                  <tr><td colSpan={5} className="px-6 py-12 text-center text-gray-500">
                    {animeList.length === 0 ? "Sync anime first to see episodes." : "Click Episodes tab after syncing to see episodes."}
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
