/**
 * playlistService.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Manages Dailymotion playlists automatically:
 *   - Fetches all channel playlists
 *   - Creates a new playlist for an anime if none exists
 *   - Adds videos to their correct playlist
 *   - Prevents duplicate additions
 *
 * Requires OAuth with the 'password' grant (user-level token) since playlist
 * creation and video assignment are write operations on the channel owner's
 * account. The standard 'client_credentials' token is read-only.
 * ─────────────────────────────────────────────────────────────────────────────
 */

const axios = require('axios');
const { parseTitle } = require('../utils/parser');

// ── Constants ─────────────────────────────────────────────────────────────────
const DM_API_BASE  = 'https://api.dailymotion.com';
const DM_TOKEN_URL = 'https://api.dailymotion.com/oauth/token';
const FETCH_TIMEOUT = 12000;

// ── User-level token cache ────────────────────────────────────────────────────
// Separate from the read-only client_credentials token in dailymotionService
let _userToken        = null;
let _userTokenExpires = 0;

// ── Playlist memory cache (refreshed each sync cycle) ────────────────────────
let _playlistCache    = null;   // Map<lowerCaseName, { id, name }>
let _playlistFetchedAt = 0;
const PLAYLIST_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

// ─────────────────────────────────────────────────────────────────────────────
// TOKEN: Password Grant (write-capable)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * getUserToken
 * ─────────────
 * Obtains a user-level OAuth token using the 'password' grant.
 * This token can create playlists and add videos.
 *
 * Requires in .env:
 *   DM_CLIENT_ID, DM_CLIENT_SECRET, DM_USERNAME, DM_PASSWORD
 */
const getUserToken = async () => {
  if (_userToken && Date.now() < _userTokenExpires - 60_000) {
    return _userToken;
  }

  const { DM_CLIENT_ID, DM_CLIENT_SECRET, DM_USERNAME, DM_PASSWORD } = process.env;

  if (!DM_CLIENT_ID || !DM_CLIENT_SECRET) {
    throw new Error('[PlaylistService] DM_CLIENT_ID and DM_CLIENT_SECRET must be set in .env');
  }
  if (!DM_USERNAME || !DM_PASSWORD) {
    throw new Error(
      '[PlaylistService] DM_USERNAME and DM_PASSWORD must be set in .env to create/manage playlists.\n' +
      'These are your Dailymotion channel login credentials.'
    );
  }

  try {
    const params = new URLSearchParams();
    params.append('grant_type',    'password');
    params.append('client_id',     DM_CLIENT_ID);
    params.append('client_secret', DM_CLIENT_SECRET);
    params.append('username',      DM_USERNAME);
    params.append('password',      DM_PASSWORD);
    params.append('scope',         'manage_playlists manage_videos');

    const { data } = await axios.post(DM_TOKEN_URL, params, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      timeout: 10_000,
    });

    _userToken        = data.access_token;
    _userTokenExpires = Date.now() + (data.expires_in || 3600) * 1000;

    console.log('[PlaylistService] User token acquired. Expires in:', data.expires_in, 's');
    return _userToken;

  } catch (error) {
    const msg = error.response?.data?.error_description || error.message;
    throw new Error('[PlaylistService] User OAuth failed: ' + msg);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// PLAYLIST CACHE
// ─────────────────────────────────────────────────────────────────────────────

/**
 * getPlaylistMap
 * ──────────────
 * Returns a Map of all channel playlists keyed by lowercase name.
 * Uses in-memory cache with 5-minute TTL to avoid hammering the API.
 *
 * @returns {Promise<Map<string, { id: string, name: string }>>}
 */
const getPlaylistMap = async () => {
  const now = Date.now();
  if (_playlistCache && now - _playlistFetchedAt < PLAYLIST_CACHE_TTL) {
    return _playlistCache;
  }

  const token   = await getUserToken();
  // Playlist management always targets the user's OWN channel — the first
  // entry when DM_CHANNEL contains a comma-separated list of channels.
  const channel = (process.env.DM_CHANNEL || '3d_donghua').split(',')[0].trim() || '3d_donghua';

  try {
    const { data } = await axios.get(DM_API_BASE + '/user/' + channel + '/playlists', {
      headers: { Authorization: 'Bearer ' + token },
      params : { fields: 'id,name', limit: 100 },
      timeout: FETCH_TIMEOUT,
    });

    const map = new Map();
    for (const pl of (data.list || [])) {
      map.set(pl.name.toLowerCase().trim(), { id: pl.id, name: pl.name });
    }

    _playlistCache    = map;
    _playlistFetchedAt = now;

    console.log('[PlaylistService] Loaded', map.size, 'playlist(s) from Dailymotion.');
    return map;

  } catch (error) {
    console.error('[PlaylistService] Failed to fetch playlists:', error.message);
    return _playlistCache || new Map();   // fall back to stale cache
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// CREATE PLAYLIST
// ─────────────────────────────────────────────────────────────────────────────

/**
 * createPlaylist
 * ──────────────
 * Creates a new public playlist on the channel.
 *
 * @param {string} name  Anime name — used as playlist name
 * @returns {Promise<{ id: string, name: string }>}
 */
const createPlaylist = async (name) => {
  const token = await getUserToken();

  try {
    console.log('[PlaylistService] Creating playlist: "' + name + '"');

    const params = new URLSearchParams();
    params.append('name',        name);
    params.append('description', name + ' — All episodes synced automatically.');
    params.append('private',     '0');    // public

    const { data } = await axios.post(DM_API_BASE + '/playlists', params, {
      headers: {
        Authorization : 'Bearer ' + token,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      timeout: FETCH_TIMEOUT,
    });

    const playlist = { id: data.id, name };

    // Update in-memory cache immediately
    if (_playlistCache) {
      _playlistCache.set(name.toLowerCase().trim(), playlist);
    }

    console.log('[PlaylistService] Created playlist "' + name + '" (id: ' + data.id + ')');
    return playlist;

  } catch (error) {
    const msg = error.response?.data?.error?.message || error.message;
    throw new Error('[PlaylistService] Failed to create playlist "' + name + '": ' + msg);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// ADD VIDEO TO PLAYLIST
// ─────────────────────────────────────────────────────────────────────────────

/**
 * getPlaylistVideoIds
 * ───────────────────
 * Returns the set of video IDs already in a playlist (duplicate guard).
 *
 * @param {string} playlistId
 * @returns {Promise<Set<string>>}
 */
const getPlaylistVideoIds = async (playlistId) => {
  const token = await getUserToken();
  const ids   = new Set();
  let page    = 1;
  let hasMore = true;

  while (hasMore && page <= 5) {
    try {
      const { data } = await axios.get(DM_API_BASE + '/playlist/' + playlistId + '/videos', {
        headers: { Authorization: 'Bearer ' + token },
        params : { fields: 'id', limit: 100, page },
        timeout: FETCH_TIMEOUT,
      });

      for (const v of (data.list || [])) ids.add(v.id);
      hasMore = data.has_more === true;
      page++;
    } catch (_) {
      break;
    }
  }

  return ids;
};

/**
 * addVideoToPlaylist
 * ──────────────────
 * Adds a video to a playlist. Skips if already present.
 *
 * @param {string} playlistId
 * @param {string} videoId     Dailymotion video ID
 * @returns {Promise<boolean>} true = added, false = already existed
 */
const addVideoToPlaylist = async (playlistId, videoId) => {
  // Duplicate check
  const existing = await getPlaylistVideoIds(playlistId);
  if (existing.has(videoId)) {
    console.log('[PlaylistService] Video', videoId, 'already in playlist', playlistId, '— skipping.');
    return false;
  }

  const token = await getUserToken();

  try {
    await axios.post(
      DM_API_BASE + '/playlist/' + playlistId + '/videos',
      'id=' + videoId,
      {
        headers: {
          Authorization : 'Bearer ' + token,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        timeout: FETCH_TIMEOUT,
      }
    );

    console.log('[PlaylistService] Added video', videoId, 'to playlist', playlistId);
    return true;

  } catch (error) {
    const msg = error.response?.data?.error?.message || error.message;
    console.error('[PlaylistService] Failed to add video ' + videoId + ': ' + msg);
    return false;
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// MAIN: AUTO-ASSIGN VIDEO TO PLAYLIST
// ─────────────────────────────────────────────────────────────────────────────

/**
 * autoAssignVideoToPlaylist
 * ──────────────────────────
 * Full pipeline:
 *  1. Parse anime name from video title
 *  2. Look up existing playlists (cached)
 *  3. Create playlist if not found
 *  4. Add video (with duplicate guard)
 *
 * This is the only function called from the sync loop.
 *
 * @param {{ id: string, title: string }} video   Dailymotion video object
 * @returns {Promise<{ status: 'added'|'exists'|'skipped'|'error', playlistName?: string }>}
 */
const autoAssignVideoToPlaylist = async (video) => {
  try {
    // ── Parse anime name from title ─────────────────────────────────────────
    const parsed = parseTitle(video.title);
    if (!parsed) {
      console.warn('[PlaylistService] Cannot parse title: "' + video.title + '" — skipping playlist assignment.');
      return { status: 'skipped' };
    }

    const animeName = parsed.animeName;
    const key       = animeName.toLowerCase().trim();

    // ── Find or create playlist ─────────────────────────────────────────────
    const playlists = await getPlaylistMap();
    let playlist    = playlists.get(key);

    if (!playlist) {
      console.log('[PlaylistService] No playlist found for "' + animeName + '" — creating...');
      playlist = await createPlaylist(animeName);
    }

    // ── Add video to playlist ───────────────────────────────────────────────
    const added = await addVideoToPlaylist(playlist.id, video.id);

    return {
      status      : added ? 'added' : 'exists',
      playlistName: playlist.name,
      playlistId  : playlist.id,
    };

  } catch (error) {
    console.error('[PlaylistService] autoAssignVideoToPlaylist error for "' + video.title + '": ' + error.message);
    return { status: 'error', error: error.message };
  }
};

/**
 * invalidatePlaylistCache
 * ────────────────────────
 * Forces a fresh fetch of playlists on next call.
 * Call this after creating a playlist externally.
 */
const invalidatePlaylistCache = () => {
  _playlistCache    = null;
  _playlistFetchedAt = 0;
};

module.exports = {
  autoAssignVideoToPlaylist,
  getPlaylistMap,
  createPlaylist,
  addVideoToPlaylist,
  invalidatePlaylistCache,
  getUserToken,
};
