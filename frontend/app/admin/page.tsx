"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Search, Edit, Trash2, Video, Database, RefreshCw, Loader2, Image as ImageIcon, Globe, ShieldAlert, Activity, Check, ChevronLeft, ChevronRight } from "lucide-react";
import api from "@/lib/api";
import { cn } from "@/lib/utils";
import { useModal } from "@/context/ModalContext";

const SyncButton = ({ action, label, onClick, variant = "default", icon, busy }: {
  action: string; label: string; onClick: () => void;
  variant?: "default" | "amber" | "danger";
  icon?: React.ReactNode; busy: string | null;
}) => (
  <button
    onClick={onClick}
    disabled={busy !== null}
    className={cn(
      "flex items-center justify-center gap-2 text-xs font-bold px-4 py-2.5 rounded-lg transition-all disabled:opacity-60 disabled:cursor-not-allowed",
      variant === "danger"
        ? "bg-red-600 hover:bg-red-700 text-white shadow-lg shadow-red-600/20"
        : variant === "amber"
          ? "bg-amber-500 hover:bg-amber-400 text-black shadow-lg shadow-amber-500/20"
          : "bg-white/5 hover:bg-white/10 text-white border border-white/10 hover:border-white/20"
    )}
  >
    {busy === action ? <Loader2 size={14} className="animate-spin" /> : icon}
    {label}
  </button>
);

export default function AdminDashboard() {
  const [animeList, setAnimeList] = useState<any[]>([]);
  const [episodeList, setEpisodeList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [episodesLoading, setEpisodesLoading] = useState(false);
  const [episodePage, setEpisodePage] = useState(1);
  const [episodeTotalPages, setEpisodeTotalPages] = useState(1);
  const [stats, setStats] = useState<{
    totalAnime: number;
    totalEpisodes: number;
    coverage: { total: number; twoOrMore: number; pct2Plus: string } | null;
  }>({
    totalAnime: 0,
    totalEpisodes: 0,
    coverage: null,
  });
  const [activeTab, setActiveTab] = useState<'anime' | 'episodes'>('anime');
  const [syncing, setSyncing] = useState<string | null>(null); // key of the action currently running
  const [coverage, setCoverage] = useState<any>(null);
  const [coverageLoading, setCoverageLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const router = useRouter();
  const { confirm, alert } = useModal();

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
    fetchStats();
    fetchAnime();
    fetchEpisodes(1, "");
  }, []);

  const fetchStats = async () => {
    try {
      const { data } = await api.get('/sync/admin-stats');
      setStats({
        totalAnime: data.totalAnime || 0,
        totalEpisodes: data.totalEpisodes || 0,
        coverage: data.coverage || null,
      });
      if (data.coverage) setCoverage(data.coverage);
    } catch (err) {
      console.error("Failed to fetch admin stats:", err);
    }
  };

  // ── Sync triggers ─────────────────────────────────────────────────────────

  const runSync = async (key: string, label: string, path: string) => {
    if (syncing) return;
    setSyncing(key);
    try {
      const { data } = await api.post(path);
      const s = data.stats || {};
      const parts = [
        s.anime !== undefined && `Anime: ${s.anime}`,
        s.added !== undefined && `Added: ${s.added}`,
        s.matched !== undefined && `Matched: ${s.matched}`,
        s.skipped !== undefined && `Skipped: ${s.skipped}`,
        s.errors !== undefined && `Errors: ${s.errors}`,
      ].filter(Boolean);
      alert(`✅ ${label} complete!${parts.length ? "\n\n" + parts.join("\n") : ""}`);
      await fetchStats();
      await fetchAnime();
      await fetchEpisodes(1, searchTerm);
    } catch (error: any) {
      alert(`${label} failed: ${error.response?.data?.message || error.message}`);
    } finally {
      setSyncing(null);
    }
  };

  const handleSync = () => runSync('legacy', 'Dailymotion sync', '/sync');

  const handleDonghuaFunSync = () => runSync('df', 'DonghuaFun sync', '/sync/donghuafun');

  const handleDonghuaWorldSync = () => runSync('dw', 'DonghuaWorld sync', '/sync/donghuaworld');

  const fetchCoverage = async () => {
    if (syncing) return;
    setSyncing('coverage');
    setCoverageLoading(true);
    try {
      const { data } = await api.get('/sync/coverage');
      setCoverage(data);
      if (data && data.total != null) {
        setStats(prev => ({
          ...prev,
          totalEpisodes: data.total,
          coverage: {
            total: data.total,
            twoOrMore: data.twoOrMore ?? data.twoPlus ?? 0,
            pct2Plus: String(data.pct2Plus ?? data.coveragePct ?? "0"),
          }
        }));
      }
    } catch (error: any) {
      alert(`Coverage report failed: ${error.response?.data?.message || error.message}`);
    } finally {
      setCoverageLoading(false);
      setSyncing(null);
    }
  };

  // Two-step destructive ops: dry-run first, then confirm
  const handlePrune = async () => {
    if (syncing) return;
    try {
      const { data: preview } = await api.post('/sync/prune');
      const s = preview.stats;
      const total = (s.dfOnly || 0) + (s.dwOnly || 0);
      const msg =
        `Dry-run preview:\n\n` +
        `DonghuaFun-only:  ${s.dfOnly}\n` +
        `DonghuaWorld-only: ${s.dwOnly}\n` +
        `Episodes to delete: ${s.episodes}\n\n` +
        `Delete these ${total} anime (keeps only content common to BOTH sites)?`;
      const ok = await confirm({
        title: "Prune Non-Common Anime",
        message: msg,
        confirmText: "Prune Anime",
        variant: "danger",
      });
      if (!ok) return;
      setSyncing('prune');
      const { data } = await api.post('/sync/prune', { confirm: true });
      alert(`✅ ${data.message}`);
      await fetchStats();
      await fetchAnime();
      await fetchEpisodes(1, searchTerm);
    } catch (error: any) {
      alert(`Prune failed: ${error.response?.data?.message || error.message}`);
    } finally {
      setSyncing(null);
    }
  };

  const handleFixServers = async () => {
    if (syncing) return;
    try {
      const { data: preview } = await api.post('/sync/fix-servers');
      if (preview.deadSourcesFound === 0) {
        alert("✅ No dead Dailymotion sources found.");
        return;
      }
      const msg =
        `Dry-run preview:\n\n` +
        `Dead Dailymotion sources: ${preview.deadSourcesFound}\n` +
        `Episodes affected: ${preview.episodesAffected}\n\n` +
        `Remove them? (The next DonghuaFun sync re-verifies and only re-attaches live ids.)`;
      const ok = await confirm({
        title: "Fix Dead Dailymotion Servers",
        message: msg,
        confirmText: "Fix Servers",
        variant: "warning",
      });
      if (!ok) return;
      setSyncing('fix-servers');
      const { data } = await api.post('/sync/fix-servers', { confirm: true });
      alert(`✅ ${data.message}`);
      await fetchStats();
    } catch (error: any) {
      alert(`Fix servers failed: ${error.response?.data?.message || error.message}`);
    } finally {
      setSyncing(null);
    }
  };

  const fetchAnime = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/anime?limit=500');
      setAnimeList(data.animeList || []);
      if (data.totalAnime) {
        setStats(prev => ({ ...prev, totalAnime: data.totalAnime }));
      }
    } catch (error) {
      console.error("Error fetching anime:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchEpisodes = async (page = 1, search = "") => {
    setEpisodesLoading(true);
    try {
      const { data } = await api.get(`/episodes/admin-list?page=${page}&limit=50&search=${encodeURIComponent(search)}`);
      setEpisodeList(data.episodes || []);
      setEpisodePage(data.page || 1);
      setEpisodeTotalPages(data.totalPages || 1);
    } catch (error) {
      console.error("Error fetching episodes:", error);
    } finally {
      setEpisodesLoading(false);
    }
  };

  const handleDeleteAnime = async (id: string, title: string) => {
    const ok = await confirm({
      title: "Delete Anime Series",
      message: `Are you sure you want to delete "${title}" and ALL its episodes? This cannot be undone.`,
      confirmText: "Delete Anime",
      variant: "danger",
    });
    if (!ok) return;
    setDeleting(id);
    try {
      await api.delete(`/anime/${id}`);
      setAnimeList(prev => prev.filter(a => a._id !== id));
      await fetchStats();
    } catch {
      alert("Failed to delete anime");
    } finally {
      setDeleting(null);
    }
  };

  const handleDeleteEpisode = async (id: string, epNum: number) => {
    const ok = await confirm({
      title: "Delete Episode",
      message: `Are you sure you want to delete Episode ${epNum}? This cannot be undone.`,
      confirmText: "Delete Episode",
      variant: "danger",
    });
    if (!ok) return;
    setDeleting(id);
    try {
      await api.delete(`/episodes/${id}`);
      setEpisodeList(prev => prev.filter(e => e._id !== id));
      await fetchStats();
    } catch {
      alert("Failed to delete episode");
    } finally {
      setDeleting(null);
    }
  };

  useEffect(() => {
    if (activeTab === 'episodes') {
      const timer = setTimeout(() => {
        fetchEpisodes(1, searchTerm);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [searchTerm, activeTab]);

  const filteredAnime = animeList.filter(a => a.title?.toLowerCase().includes(searchTerm.toLowerCase()));
  const filteredEpisodes = episodeList;
  const totalEpisodes = stats.totalEpisodes;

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
              className={cn("px-6 py-2 rounded-lg text-sm font-bold transition-all cursor-pointer",
                activeTab === 'anime' ? "bg-red-600 text-white shadow-lg" : "text-gray-400 hover:text-white")}>
              Anime
            </button>
            <button onClick={() => setActiveTab('episodes')}
              className={cn("px-6 py-2 rounded-lg text-sm font-bold transition-all cursor-pointer",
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
          <span className="text-gray-400 text-xs font-semibold">Total Anime</span>
          <span className="text-3xl font-black text-white">{stats.totalAnime || animeList.length}</span>
          <span className="text-[11px] text-gray-500">Live library catalog</span>
        </div>
        <div className="bg-[#0f0f0f] border border-white/10 p-5 rounded-2xl flex flex-col gap-1">
          <Video className="text-blue-500 mb-1" size={20} />
          <span className="text-gray-400 text-xs font-semibold">Total Episodes</span>
          <span className="text-3xl font-black text-white">
            {stats.totalEpisodes != null ? Number(stats.totalEpisodes).toLocaleString() : "Loading..."}
          </span>
          <span className="text-[11px] text-gray-500">Real-time database count</span>
        </div>
        <div className="bg-[#0f0f0f] border border-white/10 p-5 rounded-2xl flex flex-col gap-1">
          <Activity className="text-amber-400 mb-1" size={20} />
          <span className="text-gray-400 text-xs font-semibold">2+ Server Coverage</span>
          <span className="text-3xl font-black text-white">
            {stats.coverage?.pct2Plus != null
              ? `${stats.coverage.pct2Plus}%`
              : coverage?.coveragePct != null
              ? `${coverage.coveragePct}%`
              : "—"}
          </span>
          <span className="text-[11px] text-gray-500">
            {stats.coverage && stats.coverage.twoOrMore != null && stats.coverage.total != null
              ? `${Number(stats.coverage.twoOrMore).toLocaleString()} / ${Number(stats.coverage.total).toLocaleString()} eps`
              : coverage?.hasBothDailymotionServers != null
              ? `${coverage.hasBothDailymotionServers} eps w/ both DM servers`
              : "Live multi-source coverage"}
          </span>
        </div>
        <div className="bg-[#0f0f0f] border border-white/10 p-5 rounded-2xl flex flex-col justify-between gap-2">
          <div>
            <p className="text-gray-400 text-xs mb-1 font-semibold">Auto-Sync Schedule</p>
            <p className="text-green-500 font-bold text-sm leading-snug">✅ Every 15 min</p>
            <p className="text-gray-500 text-[11px] leading-snug mt-1">
              DonghuaFun 9:00 AM / 4:30 PM<br />
              DonghuaWorld 9:30 AM / 5:00 PM (IST)
            </p>
          </div>
          <button onClick={handleSync} disabled={syncing !== null}
            className="flex items-center justify-center gap-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 px-4 py-2 rounded-lg transition-all disabled:opacity-60 cursor-pointer">
            {syncing === 'legacy' ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
            {syncing === 'legacy' ? "Syncing..." : "Dailymotion Sync"}
          </button>
        </div>
      </div>

      {/* Sync & Maintenance Tools */}
      <div className="bg-[#0f0f0f] border border-white/10 rounded-2xl p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">Sync & Maintenance</h2>
          <div className="flex flex-wrap gap-2">
            <SyncButton action="coverage" label="Coverage Report" onClick={fetchCoverage} busy={syncing}
              icon={coverageLoading ? <Loader2 size={14} className="animate-spin" /> : <Activity size={14} />} />
            <SyncButton action="fix-servers" label="Fix Dead Servers" onClick={handleFixServers} busy={syncing}
              variant="danger" icon={<ShieldAlert size={14} />} />
            <SyncButton action="prune" label="Prune Non-Common" onClick={handlePrune} busy={syncing}
              variant="danger" icon={<Trash2 size={14} />} />
            <SyncButton action="dw" label="DonghuaWorld Sync" onClick={handleDonghuaWorldSync} busy={syncing}
              variant="amber" icon={<Globe size={14} />} />
            <SyncButton action="df" label="DonghuaFun Sync" onClick={handleDonghuaFunSync} busy={syncing}
              icon={<RefreshCw size={14} />} />
          </div>
        </div>
        {coverage && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            <div className="bg-white/5 rounded-lg px-3 py-2">
              <span className="text-gray-400">Total episodes</span>
              <div className="text-white font-black text-lg">{coverage.total}</div>
            </div>
            <div className="bg-white/5 rounded-lg px-3 py-2">
              <span className="text-gray-400">No working server</span>
              <div className="text-red-400 font-black text-lg">{coverage.byServerCount?.["0"]}</div>
            </div>
            <div className="bg-white/5 rounded-lg px-3 py-2">
              <span className="text-gray-400">Single server only</span>
              <div className="text-amber-400 font-black text-lg">{coverage.singleServerOnly}</div>
            </div>
            <div className="bg-white/5 rounded-lg px-3 py-2">
              <span className="text-gray-400">Has Dailymotion World</span>
              <div className="text-white font-black text-lg">{coverage.hasDailymotionWorld}</div>
            </div>
          </div>
        )}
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
                  <tr><td colSpan={4} className="px-6 py-12 text-center text-gray-500">No anime found. Click &quot;DonghuaFun Sync&quot; or &quot;DonghuaWorld Sync&quot; above to import.</td></tr>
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
                {episodesLoading ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-16 text-center text-gray-400">
                      <div className="flex items-center justify-center gap-2">
                        <Loader2 className="animate-spin text-red-500" size={20} />
                        <span>Loading episodes...</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  <>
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
                        No episodes found.
                      </td></tr>
                    )}
                  </>
                )}
              </tbody>
            </table>

            {/* Pagination Controls */}
            {episodeTotalPages > 1 && (
              <div className="flex items-center justify-between px-6 py-4 border-t border-white/5 bg-white/[0.02]">
                <div className="text-xs text-gray-400">
                  Page <span className="text-white font-bold">{episodePage}</span> of{" "}
                  <span className="text-white font-bold">{episodeTotalPages}</span> (Showing up to 50 per page)
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      const prev = Math.max(1, episodePage - 1);
                      fetchEpisodes(prev, searchTerm);
                    }}
                    disabled={episodePage <= 1 || episodesLoading}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs font-medium hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed transition"
                  >
                    <ChevronLeft size={14} /> Previous
                  </button>
                  <button
                    onClick={() => {
                      const next = Math.min(episodeTotalPages, episodePage + 1);
                      fetchEpisodes(next, searchTerm);
                    }}
                    disabled={episodePage >= episodeTotalPages || episodesLoading}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs font-medium hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed transition"
                  >
                    Next <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
