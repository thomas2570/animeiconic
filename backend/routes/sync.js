/**
 * sync.js — Manual Sync Route
 * ─────────────────────────────────────────────────────────────────────────────
 * Provides HTTP endpoints to trigger and inspect the Dailymotion sync process.
 *
 *  POST /api/sync              — Trigger a full sync immediately
 *  GET  /api/sync/status       — View last sync result
 *  GET  /api/sync/token-test   — Verify Dailymotion OAuth token (debug)
 * ─────────────────────────────────────────────────────────────────────────────
 */

const express = require('express');
const router  = express.Router();

const { syncVideos, getAccessToken } = require('../services/dailymotionService');

// ── In-memory last-run store ─────────────────────────────────────────────────
let lastSyncResult = null;
let isSyncing      = false;

// ── GET /api/sync/admin-stats ────────────────────────────────────────────────
// Fast real-time counts and coverage for admin dashboard
router.get('/admin-stats', async (req, res) => {
  try {
    const Anime = require('../models/Anime');
    const Episode = require('../models/Episode');

    const [totalAnime, totalEpisodes, twoPlus] = await Promise.all([
      Anime.countDocuments(),
      Episode.countDocuments(),
      Episode.countDocuments({ 'sources.1': { $exists: true } }),
    ]);

    const pct2Plus = totalEpisodes > 0 ? ((twoPlus / totalEpisodes) * 100).toFixed(1) : '0';

    res.json({
      totalAnime,
      totalEpisodes,
      coverage: {
        total: totalEpisodes,
        twoOrMore: twoPlus,
        pct2Plus,
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ── POST /api/sync ────────────────────────────────────────────────────────────
/**
 * Trigger a manual sync.
 * Returns 409 if a sync is already running to prevent stacking.
 */
router.post('/', async (req, res) => {
  if (isSyncing) {
    return res.status(409).json({
      success: false,
      message: 'A sync is already in progress. Please wait.',
    });
  }

  isSyncing = true;
  const startTime = Date.now();

  try {
    const stats = await syncVideos();

    lastSyncResult = {
      success  : true,
      startedAt: new Date(startTime).toISOString(),
      duration : `${((Date.now() - startTime) / 1000).toFixed(2)}s`,
      ...stats,
    };

    return res.json({
      success: true,
      message: `Sync completed. Added ${stats.added} episode(s).`,
      result : lastSyncResult,
    });

  } catch (error) {
    lastSyncResult = {
      success  : false,
      startedAt: new Date(startTime).toISOString(),
      duration : `${((Date.now() - startTime) / 1000).toFixed(2)}s`,
      error    : error.message,
    };

    return res.status(500).json({
      success: false,
      message: 'Sync failed.',
      error  : error.message,
    });

  } finally {
    isSyncing = false;
  }
});

// ── GET /api/sync/status ──────────────────────────────────────────────────────
/**
 * Returns the result of the most recent sync run.
 */
router.get('/status', (req, res) => {
  return res.json({
    isSyncing,
    lastSyncResult: lastSyncResult || { message: 'No sync has run yet.' },
  });
});

// ── GET /api/sync/token-test ──────────────────────────────────────────────────
router.get('/token-test', async (req, res) => {
  try {
    const token = await getAccessToken();
    return res.json({
      success  : true,
      message  : 'OAuth token acquired successfully.',
      tokenPreview: `${token.slice(0, 8)}…`,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to acquire OAuth token.',
      error  : error.message,
    });
  }
});

// ── GET /api/sync/playlists ───────────────────────────────────────────────────
/**
 * Returns the current list of Dailymotion playlists on the channel.
 * Useful to verify what the system sees.
 */
router.get('/playlists', async (req, res) => {
  try {
    const { getPlaylistMap } = require('../services/playlistService');
    const map = await getPlaylistMap();
    const list = Array.from(map.values());
    return res.json({ success: true, count: list.length, playlists: list });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// ── POST /api/sync/assign-playlists ──────────────────────────────────────────
/**
 * Manually triggers auto-playlist-assignment for all channel videos.
 * Useful to backfill playlists for videos uploaded before this feature.
 */
router.post('/assign-playlists', async (req, res) => {
  try {
    const { fetchChannelVideos } = require('../services/dailymotionService');
    const { autoAssignVideoToPlaylist } = require('../services/playlistService');

    const videos  = await fetchChannelVideos();
    const results = { added: 0, exists: 0, skipped: 0, errors: 0, details: [] };

    for (const video of videos) {
      const result = await autoAssignVideoToPlaylist(video);
      results[result.status] = (results[result.status] || 0) + 1;
      results.details.push({
        videoId     : video.id,
        title       : video.title,
        status      : result.status,
        playlistName: result.playlistName,
        error       : result.error,
      });
    }

    return res.json({ success: true, processed: videos.length, results });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// ── POST /api/sync/rumble ──────────────────────────────────────────────────────
/**
 * Manually trigger the Rumble channel sync (attaches Rumble sources to
 * matching episodes). Requires RUMBLE_CHANNEL in .env.
 */
router.post('/rumble', async (req, res) => {
  try {
    const { syncRumbleSources } = require('../services/rumbleService');
    const stats = await syncRumbleSources();
    return res.json({
      success: true,
      message: `Rumble sync completed. Matched ${stats.matched} episode(s).`,
      stats,
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// ── POST /api/sync/donghuastream ───────────────────────────────────────────────
/**
 * Manually trigger the donghuastream.org catalog import.
 *
 * Query params (all optional):
 *   maxSitemaps  – number of post-sitemapN.xml files to scan (default 40)
 *   maxEpisodes  – stop after importing this many episodes (default: all)
 *
 * The sync only runs when DONGHUASTREAM_ENABLED=true in .env.
 */
router.post('/donghuastream', async (req, res) => {
  try {
    if (process.env.DONGHUASTREAM_ENABLED !== 'true') {
      return res.status(400).json({
        success: false,
        message: 'DONGHUASTREAM_ENABLED must be set to "true" in .env to run this sync.',
      });
    }

    const { syncDonghuaStream } = require('../services/donghuastreamService');

    const maxSitemaps = parseInt(req.query.maxSitemaps, 10) || undefined;
    const maxEpisodes = parseInt(req.query.maxEpisodes, 10) || undefined;

    const stats = await syncDonghuaStream({
      maxSitemaps,
      maxEpisodes,
    });

    return res.json({
      success: true,
      message: `DonghuaStream import completed. Added ${stats.added}, matched ${stats.matched}.`,
      stats,
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// ── POST /api/sync/donghuafun ─────────────────────────────────────────────────
/**
 * Manually trigger the donghuafun.com catalog import.
 *
 * Query params (all optional):
 *   maxAnime  – stop after importing this many anime (default: all)
 *   reset     – wipe existing Anime/Episode/Comment data first ("true")
 *
 * The sync only runs when DONGHUAFUN_ENABLED=true in .env.
 */
router.post('/donghuafun', async (req, res) => {
  try {
    if (process.env.DONGHUAFUN_ENABLED !== 'true') {
      return res.status(400).json({
        success: false,
        message: 'DONGHUAFUN_ENABLED must be set to "true" in .env to run this sync.',
      });
    }

    const { syncDonghuaFun } = require('../services/donghuafunService');

    const maxAnime = parseInt(req.query.maxAnime, 10) || undefined;

    // Optional full reset: wipe all anime/episodes/comments so the DB contains
    // ONLY donghuafun data (matches "don't use luciferdonghua anymore").
    if (req.query.reset === 'true') {
      const Anime = require('../models/Anime');
      const Episode = require('../models/Episode');
      const Comment = require('../models/Comment');
      await Promise.all([
        Anime.deleteMany({}),
        Episode.deleteMany({}),
        Comment.deleteMany({}),
      ]);
      console.log('[DonghuaFunService] 🧹 Wiped existing anime/episode/comment data.');
    }

    const stats = await syncDonghuaFun({ maxAnime });

    return res.json({
      success: true,
      message: `DonghuaFun import completed. Anime: ${stats.anime}, episodes added: ${stats.added}.`,
      stats,
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// ── POST /api/sync/donghuaworld ───────────────────────────────────────────────
/**
 * Manually trigger the donghuaworld.com catalog import.
 *
 * Query params (all optional):
 *   maxAnime  – stop after importing this many anime (default: all)
 *
 * The sync only runs when DONGHUAWORLD_ENABLED=true in .env.
 */
router.post('/donghuaworld', async (req, res) => {
  try {
    if (process.env.DONGHUAWORLD_ENABLED !== 'true') {
      return res.status(400).json({
        success: false,
        message: 'DONGHUAWORLD_ENABLED must be set to "true" in .env to run this sync.',
      });
    }

    const { syncDonghuaWorld } = require('../services/donghuaworldService');
    const maxAnime = parseInt(req.query.maxAnime, 10) || undefined;

    const stats = await syncDonghuaWorld({ maxAnime });

    return res.json({
      success: true,
      message: `DonghuaWorld import completed. Anime: ${stats.anime}, episodes added: ${stats.added}.`,
      stats,
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// ── GET /api/sync/coverage ───────────────────────────────────────────────────
/**
 * Server-coverage report.
 *
 * Counts episodes by how many video servers (sources) they carry, so you can
 * monitor how much of the catalog has a working fallback — especially the
 * second Dailymotion server from donghuaworld.com.
 *
 *   GET /api/sync/coverage
 *
 * Response:
 *   total                       — all episodes
 *   byServerCount               — { "0": n, "1": n, "2": n, "3+": n }
 *   hasDailymotionWorld         — episodes with the "Dailymotion World" server
 *   hasBothDailymotionServers   — episodes with BOTH Dailymotion + Dailymotion World
 *   singleServerOnly            — episodes with exactly one server (no fallback)
 *   byLabel                     — episodes per source label
 *   coveragePct                 — % of episodes with 2+ servers
 *
 * "Working server" is counted per episode as: the number of entries in its
 * `sources` array (legacy episodes that only have a top-level `videoId` count
 * as 1). Episodes with 0 servers have no playable source at all.
 */
router.get('/coverage', async (req, res) => {
  try {
    const Episode = require('../models/Episode');

    const [agg] = await Episode.aggregate([
      {
        $project: {
          srcLen  : { $size: { $ifNull: ['$sources', []] } },
          hasLegacy: {
            $cond: [
              { $ne: [{ $ifNull: ['$videoId', ''] }, ''] },
              1, 0,
            ],
          },
          labels: { $map: { input: { $ifNull: ['$sources', []] }, as: 's', in: '$$s.label' } },
        },
      },
      {
        $project: {
          effective: { $max: ['$srcLen', '$hasLegacy'] },
          hasDw     : { $in: ['Dailymotion World', '$labels'] },
          hasDm     : { $in: ['Dailymotion', '$labels'] },
        },
      },
      {
        $group: {
          _id       : null,
          total     : { $sum: 1 },
          zero      : { $sum: { $cond: [{ $eq: ['$effective', 0] }, 1, 0] } },
          one       : { $sum: { $cond: [{ $eq: ['$effective', 1] }, 1, 0] } },
          two       : { $sum: { $cond: [{ $eq: ['$effective', 2] }, 1, 0] } },
          threePlus : { $sum: { $cond: [{ $gte: ['$effective', 3] }, 1, 0] } },
          withDw    : { $sum: { $cond: ['$hasDw', 1, 0] } },
          withBothDm: { $sum: { $cond: [{ $and: ['$hasDw', '$hasDm'] }, 1, 0] } },
        },
      },
    ]);

    const byLabelAgg = await Episode.aggregate([
      { $unwind: { path: '$sources', preserveNullAndEmptyArrays: false } },
      { $group: { _id: '$sources.label', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);

    const byLabel = {};
    byLabelAgg.forEach((row) => { byLabel[row._id || '(no label)'] = row.count; });

    const total = agg ? agg.total : 0;
    const multi = agg ? agg.two + agg.threePlus : 0;

    return res.json({
      success   : true,
      generatedAt: new Date().toISOString(),
      total,
      byServerCount: {
        '0' : agg ? agg.zero : 0,
        '1' : agg ? agg.one : 0,
        '2' : agg ? agg.two : 0,
        '3+': agg ? agg.threePlus : 0,
      },
      hasDailymotionWorld      : agg ? agg.withDw : 0,
      hasBothDailymotionServers: agg ? agg.withBothDm : 0,
      singleServerOnly         : agg ? agg.one : 0,
      byLabel,
      twoOrMore                : multi,
      twoPlus                  : multi,
      pct2Plus                 : total ? ((multi / total) * 100).toFixed(1) : '0',
      coveragePct: total ? Math.round((multi / total) * 1000) / 10 : 0,
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// ── POST /api/sync/prune ──────────────────────────────────────────────────────
/**
 * Prune the catalog down to content that is COMMON to both source sites
 * (donghuafun.com + donghuaworld.com).
 *
 *   POST /api/sync/prune            → dry-run preview (no deletion)
 *   POST /api/sync/prune            body { confirm: true } → actually delete
 *   POST /api/sync/prune?dry=true   → explicit dry-run
 *
 * Deletes anime that exist on only ONE of the two sites (DonghuaFun-only or
 * DonghuaWorld-only) plus their orphan episodes. Anime with both ids — or
 * neither (legacy/user entries) — are left alone.
 */
router.post('/prune', async (req, res) => {
  try {
    const { pruneNonCommon } = require('../services/commonContentService');
    const dryRun = req.query.dry === 'true' || !req.body || !req.body.confirm;
    const stats = await pruneNonCommon({ dryRun, force: true });
    return res.json({
      success: true,
      dryRun,
      message: dryRun
        ? 'Dry-run — nothing deleted. Send { "confirm": true } to actually prune.'
        : `Pruned ${stats.dfOnly + stats.dwOnly} anime + ${stats.episodes} episodes.`,
      stats,
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// ── POST /api/sync/fix-servers ────────────────────────────────────────────────
/**
 * Remove dead Dailymotion sources (deleted uploads that render
 * "This video cannot be played on this site") from every episode.
 *
 *   POST /api/sync/fix-servers            → dry-run preview
 *   POST /api/sync/fix-servers            body { confirm: true } → apply
 *
 * The Dailymotion liveness check is cached per process, so repeated calls are
 * cheap. The next DonghuaFun sync will re-verify + re-attach only LIVE ids.
 */
router.post('/fix-servers', async (req, res) => {
  try {
    const Episode = require('../models/Episode');
    const { isDmAlive } = require('../services/donghuafunService');

    const apply = req.body && req.body.confirm === true;
    const eps = await Episode.find({ sources: { $elemMatch: { type: 'dailymotion' } } })
      .select('sources animeId episodeNumber')
      .lean();

    const deadById = new Map(); // videoId → dead?
    let deadCount = 0;
    const affected = [];

    for (const ep of eps) {
      const dmSources = (ep.sources || []).filter((s) => s.type === 'dailymotion');
      for (const s of dmSources) {
        const id = String(s.videoId);
        if (!deadById.has(id)) {
          const alive = await isDmAlive(id);
          deadById.set(id, !alive);
        }
        if (deadById.get(id)) {
          deadCount++;
          affected.push({ epId: ep._id, videoId: id });
        }
      }
    }

    let pulled = 0;
    if (apply && affected.length) {
      // group by episode id for efficient $pull
      const byEp = {};
      affected.forEach((a) => { (byEp[a.epId] = byEp[a.epId] || []).push(a.videoId); });
      for (const [epId, videoIds] of Object.entries(byEp)) {
        await Episode.updateOne({ _id: epId }, { $pull: { sources: { videoId: { $in: videoIds } } } });
        pulled += videoIds.length;
      }
    }

    return res.json({
      success  : true,
      dryRun   : !apply,
      deadSourcesFound: deadCount,
      episodesAffected: affected.length ? new Set(affected.map((a) => String(a.epId))).size : 0,
      pulled,
      message  : apply
        ? `Removed ${pulled} dead Dailymotion source(s).`
        : `Dry-run — found ${deadCount} dead source(s) on ${affected.length ? new Set(affected.map((a) => String(a.epId))).size : 0} episode(s). Send { "confirm": true } to remove.`,
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// ── POST /api/sync/parse-title ────────────────────────────────────────────────
/**
 * Test the hybrid AI+Regex title parser.
 * Body: { "title": "🔥 EP45 Perfect World Hindi Dub Full HD" }
 * Returns parsed animeName, episodeNumber, and which engine was used (regex/ai).
 */
router.post('/parse-title', async (req, res) => {
  const { title } = req.body;
  if (!title) return res.status(400).json({ error: 'title is required in request body' });

  try {
    const { normaliseTitle, getCacheStats } = require('../services/aiTitleService');
    const result = await normaliseTitle(title);

    return res.json({
      input    : title,
      result   : result || null,
      parsed   : result ? true : false,
      engine   : result?.source || 'none',
      ai_active: !!process.env.GEMINI_API_KEY,
      cache    : getCacheStats(),
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

module.exports = router;
