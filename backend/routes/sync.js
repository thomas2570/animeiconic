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
