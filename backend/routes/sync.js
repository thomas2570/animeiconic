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
