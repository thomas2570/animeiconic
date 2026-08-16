/**
 * dailymotionService.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Handles all communication with the Dailymotion API:
 *   1. OAuth 2.0 token acquisition (client_credentials flow)
 *   2. Fetching channel videos with pagination
 *   3. Playlist-based sync (groups videos by playlist → anime)
 *   4. Title-based sync (fallback when no playlists exist)
 *
 * Environment variables required:
 *   DM_CLIENT_ID      – Dailymotion API key
 *   DM_CLIENT_SECRET  – Dailymotion API secret
 *   DM_CHANNEL        – Channel username  (default: 3d_donghua)
 * ─────────────────────────────────────────────────────────────────────────────
 */

const axios       = require('axios');
const Anime       = require('../models/Anime');
const Episode     = require('../models/Episode');
const { parseTitle, generateSlug } = require('../utils/parser');
const { enrichAnimeMetadata }      = require('./animeMetadataService');
const { autoAssignVideoToPlaylist } = require('./playlistService');
const { normaliseTitle }           = require('./aiTitleService');

// ── Constants ────────────────────────────────────────────────────────────────
const DM_API_BASE  = 'https://api.dailymotion.com';
const DM_TOKEN_URL = 'https://api.dailymotion.com/oauth/token';

// Fields to request from Dailymotion video objects
const VIDEO_FIELDS = 'id,title,thumbnail_720_url,thumbnail_url,created_time,duration,url';

// ── In-memory token cache ────────────────────────────────────────────────────
let _cachedToken     = null;
let _tokenExpiresAt  = 0;   // Unix timestamp (ms)

// ── Axios instance with sensible defaults ────────────────────────────────────
const dmAxios = axios.create({
  baseURL: DM_API_BASE,
  timeout: 15000,
});

/**
 * dmGetWithFallback
 * ─────────────────
 * GET a Dailymotion endpoint, trying the OAuth token first, then retrying
 * WITHOUT a token when the token is missing/invalid (401/403).
 *
 * Reading a PUBLIC channel (videos, playlists) does not require a token, so
 * this keeps the sync working even if the app's OAuth credentials are not
 * fully configured or the token scope is rejected.
 *
 * @param {string} url     Endpoint path, e.g. `/user/${channel}/videos`
 * @param {object} params  Query params (fields, limit, page, sort...)
 * @returns {Promise<{ data: object }>} Axios response
 */
const dmGetWithFallback = async (url, params) => {
  try {
    const token = await getAccessToken();
    return await dmAxios.get(url, {
      headers: { Authorization: `Bearer ${token}` },
      params,
    });
  } catch (error) {
    const status = error.response?.status;
    // 401/403 = token rejected; no response = token acquisition failed
    // (missing DM_CLIENT_ID/SECRET). Both are fine for public reads.
    const canRetryPublic = status === 401 || status === 403 || !error.response;

    if (canRetryPublic) {
      console.warn(
        `[DailymotionService] OAuth unavailable${status ? ` (${status})` : ''} — retrying public request: ${url}`
      );
      return dmAxios.get(url, { params });
    }

    throw error;
  }
};

// ── OAuth 2.0 Token Management ───────────────────────────────────────────────

/**
 * getAccessToken
 * ──────────────
 * Returns a valid Bearer token using the OAuth 2.0 client_credentials grant.
 * Tokens are cached and reused until 60 seconds before expiry.
 *
 * Throws if DM_CLIENT_ID or DM_CLIENT_SECRET are not configured.
 */
const getAccessToken = async () => {
  // Return cached token if still valid
  if (_cachedToken && Date.now() < _tokenExpiresAt - 60_000) {
    return _cachedToken;
  }

  const clientId     = process.env.DM_CLIENT_ID;
  const clientSecret = process.env.DM_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error(
      '[DailymotionService] DM_CLIENT_ID and DM_CLIENT_SECRET must be set in .env'
    );
  }

  try {
    const params = new URLSearchParams();
    params.append('grant_type',    'client_credentials');
    params.append('client_id',     clientId);
    params.append('client_secret', clientSecret);

    const { data } = await axios.post(DM_TOKEN_URL, params, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      timeout: 10_000,
    });

    _cachedToken    = data.access_token;
    _tokenExpiresAt = Date.now() + (data.expires_in || 3600) * 1000;

    console.log('[DailymotionService] ✅ OAuth token acquired. Expires in:', data.expires_in, 's');
    return _cachedToken;

  } catch (error) {
    const message = error.response?.data?.error_description || error.message;
    throw new Error(`[DailymotionService] OAuth token request failed: ${message}`);
  }
};

// ── Video Fetching ───────────────────────────────────────────────────────────

/**
 * getChannels
 * ────────────
 * Returns the list of Dailymotion channels to sync, from DM_CHANNEL.
 * Supports comma-separated values so you can sync your own channel AND
 * import other public channels (e.g. luciferdonghua's) in one run:
 *   DM_CHANNEL=3d_donghua,luciferdonghua00
 *
 * @returns {string[]}
 */
const getChannels = () =>
  (process.env.DM_CHANNEL || '3d_donghua')
    .split(',')
    .map((c) => c.trim())
    .filter(Boolean);

/**
 * fetchChannelVideos
 * ──────────────────
 * Fetches ALL videos from a Dailymotion channel with automatic pagination
 * (follows `has_more` + `page` cursor until exhausted).
 *
 * @param {object} options
 * @param {number} [options.maxPages=10]   - Safety ceiling on pagination
 * @param {number} [options.limit=100]     - Results per page (max 100)
 * @param {string} [options.channel]       - Channel to fetch (default: first in DM_CHANNEL)
 * @returns {Promise<Array>}               - Flat array of video objects
 */
const fetchChannelVideos = async ({ maxPages = 10, limit = 100, channel } = {}) => {
  const channelName = channel || getChannels()[0] || '3d_donghua';

  let allVideos = [];
  let page      = 1;
  let hasMore   = true;

  console.log(`[DailymotionService] Fetching videos for channel: ${channelName}`);

  while (hasMore && page <= maxPages) {
    try {
      const { data } = await dmGetWithFallback(`/user/${channelName}/videos`, {
        fields : VIDEO_FIELDS,
        limit,
        page,
        sort  : 'recent',
      });

      const videos = data.list || [];
      allVideos = allVideos.concat(videos);
      hasMore   = data.has_more === true;
      page++;

      console.log(`[DailymotionService] Page ${page - 1}: fetched ${videos.length} videos (total: ${allVideos.length})`);

      // Respect Dailymotion rate limits
      if (hasMore) await sleep(300);

    } catch (error) {
      // 401 = token expired mid-pagination; invalidate cache and rethrow
      if (error.response?.status === 401) {
        _cachedToken   = null;
        _tokenExpiresAt = 0;
      }
      throw new Error(`[DailymotionService] Failed fetching page ${page}: ${error.message}`);
    }
  }

  return allVideos;
};

/**
 * fetchPlaylists
 * ──────────────
 * Returns all playlists owned by the channel user.
 *
 * @returns {Promise<Array<{ id: string, name: string }>>}
 */
const fetchPlaylists = async (channel) => {
  const channelName = channel || getChannels()[0] || '3d_donghua';

  try {
    const { data } = await dmGetWithFallback('/playlists', {
      owner : channelName,
      fields: 'id,name',
      limit : 100,
    });
    return data.list || [];
  } catch (error) {
    console.warn('[DailymotionService] Could not fetch playlists:', error.message);
    return [];
  }
};

/**
 * fetchPlaylistVideos
 * ───────────────────
 * Returns all videos in a specific playlist (paginated).
 *
 * @param {string} playlistId
 * @returns {Promise<Array>}
 */
const fetchPlaylistVideos = async (playlistId) => {
  let allVideos = [];
  let page      = 1;
  let hasMore   = true;

  while (hasMore && page <= 10) {
    const { data } = await dmGetWithFallback(`/playlist/${playlistId}/videos`, {
      fields: VIDEO_FIELDS,
      limit : 100,
      page,
    });

    allVideos = allVideos.concat(data.list || []);
    hasMore   = data.has_more === true;
    page++;
    if (hasMore) await sleep(300);
  }

  return allVideos;
};

// ── Sync Logic ───────────────────────────────────────────────────────────────

/**
 * syncVideos
 * ──────────
 * Main entry point for the sync process.
 *
 * Strategy:
 *  1. Try playlist-based sync first (more accurate grouping).
 *  2. Fall back to title-parsing for any videos NOT in a playlist.
 *
 * @returns {Promise<{ added: number, skipped: number, errors: number }>}
 */
const syncVideos = async () => {
  const stats = { added: 0, skipped: 0, errors: 0, playlistsCreated: 0, playlistsAssigned: 0 };

  console.log('\n' + '─'.repeat(60));
  console.log('[DailymotionService] Sync started at ' + new Date().toLocaleString());
  console.log('─'.repeat(60));

  try {
    const channels = getChannels();

    for (const channel of channels) {
      console.log('\n' + '═'.repeat(40));
      console.log(`[DailymotionService] Processing channel: ${channel}`);
      console.log('═'.repeat(40));

      // ── Phase 1: Playlist-based sync (reads existing playlists) ────────────
      const playlists = await fetchPlaylists(channel);
      const syncedVideoIds = new Set();

      if (playlists.length > 0) {
        console.log('[DailymotionService] Found ' + playlists.length + ' playlist(s). Running playlist sync.');
        for (const playlist of playlists) {
          await syncPlaylist(playlist, stats, syncedVideoIds);
        }
      }

      // ── Phase 2: Process ALL channel videos ────────────────────────────────
      // Non-playlist videos get title-based sync + auto playlist assignment
      console.log(`[DailymotionService] Scanning all videos on channel: ${channel}`);
      const allChannelVideos = await fetchChannelVideos({ channel });

      for (const video of allChannelVideos) {
        if (!syncedVideoIds.has(video.id)) {
          // Sync to DB by title
          await syncSingleVideoByTitle(video, stats);

          // Auto-assign to Dailymotion playlist (creates playlist if needed)
          if (process.env.DM_USERNAME && process.env.DM_PASSWORD) {
            const result = await autoAssignVideoToPlaylist(video);
            if (result.status === 'added') {
              stats.playlistsAssigned++;
              console.log('[PlaylistAutoAssign] "' + video.title + '" -> playlist "' + result.playlistName + '"');
            }
          }
        }
      }
    }

  } catch (error) {
    console.error('[DailymotionService] Sync failed: ' + error.message);
    stats.errors++;
  }

  console.log(
    '\n[DailymotionService] Sync complete | Added: ' + stats.added +
    ' | Skipped: ' + stats.skipped +
    ' | Errors: ' + stats.errors +
    ' | Playlist assignments: ' + stats.playlistsAssigned
  );
  console.log('─'.repeat(60) + '\n');

  return stats;
};

// ── Internal Helpers ─────────────────────────────────────────────────────────

/**
 * syncPlaylist
 * ────────────
 * Syncs all videos in a playlist under an auto-created-or-found Anime document.
 *
 * @param {{ id: string, name: string }} playlist
 * @param {object}  stats        - Mutable stats counter
 * @param {Set}     syncedIds    - Tracks video IDs already synced
 */
const syncPlaylist = async (playlist, stats, syncedIds) => {
  console.log('\n[Sync] Playlist: "' + playlist.name + '"');

  // Anime is ALWAYS the playlist name — never the video title
  const anime = await findOrCreateAnime(
    playlist.name,
    generateSlug(playlist.name)
  );

  const videos = await fetchPlaylistVideos(playlist.id);
  console.log('[Sync]   -> ' + videos.length + ' video(s) in playlist');

  // Pre-compute accepted anime names for this playlist:
  // playlist name itself + any alias that expands TO this playlist name
  const { resolveAlias, cleanAnimeName } = require('../utils/parser');
  const playlistLower = playlist.name.toLowerCase().trim();
  // Reverse-lookup: what abbreviations point to this playlist's anime?
  const { ALIAS_MAP_REVERSE } = (() => {
    // Build a reverse map internally
    const ALIAS_MAP = {
      'BTTH': 'Battle Through The Heavens', 'BTHH': 'Battle Through The Heavens',
      'BTH' : 'Battle Through The Heavens', 'SL'  : 'Soul Land',
      'SL2' : 'Soul Land 2',               'SL3' : 'Soul Land 3',
      'ST'  : 'Swallowed Star',             'PW'  : 'Perfect World',
      'SOC' : 'Sword of Coming',            'YYQ' : 'Yuan Zun',
    };
    const rev = new Set([playlistLower]);
    for (const [abbr, full] of Object.entries(ALIAS_MAP)) {
      if (full.toLowerCase() === playlistLower) rev.add(abbr.toLowerCase());
    }
    return { ALIAS_MAP_REVERSE: rev };
  })();

  for (let i = 0; i < videos.length; i++) {
    const video = videos[i];

    // ── STRICT title-match guard (runs for ALL videos) ────────────────────────
    // Step 1: try fast regex parser
    // Step 2: if regex fails, try AI (handles titles without episode keywords
    //         like "Sword of coming" or "BTTH new episode preview")
    // If EITHER returns an anime name that doesn't match this playlist → SKIP.
    let parsed = parseTitle(video.title);

    if (!parsed) {
      // Regex failed — try AI to still get the anime name for mismatch checking
      parsed = await normaliseTitle(video.title);
    }

    if (parsed && parsed.animeName) {
      const parsedLower = parsed.animeName.toLowerCase().trim();
      const isMatch =
        parsedLower === playlistLower ||
        ALIAS_MAP_REVERSE.has(parsedLower) ||
        // Allow partial match for titles like "Battle through the heavens" vs playlist "battle through the heavens"
        playlistLower.includes(parsedLower) ||
        parsedLower.includes(playlistLower);

      if (!isMatch) {
        console.warn(
          '[Sync] MISMATCH — SKIP: "' + video.title + '"' +
          ' identified as "' + parsed.animeName + '"' +
          ' but playlist is "' + playlist.name + '".' +
          ' Remove this video from the Dailymotion playlist.'
        );
        stats.skipped++;
        continue;
      }
    }
    // If both regex AND AI return null → title is truly unidentifiable.
    // In that case, trust the playlist (e.g. "BTTH new episode preview" is
    // clearly a BTTH video even without a parseable episode number).


    const epNumber = (parsed?.episodeNumber) ?? extractEpisodeNumber(video.title) ?? (i + 1);
    console.log('[Sync] ADD: EP' + epNumber + ' "' + video.title + '" -> "' + anime.title + '"');
    syncedIds.add(video.id);
    await upsertEpisode({ anime, video, epNumber, stats });
  }
};


/**
 * syncSingleVideoByTitle
 * ──────────────────────
 * Parses a video title, finds/creates the relevant Anime, then upserts
 * the episode. Skips videos whose titles cannot be parsed.
 *
 * @param {object} video
 * @param {object} stats
 */
const syncSingleVideoByTitle = async (video, stats) => {
  // Use hybrid AI+Regex normaliser (AI only called if regex fails)
  const parsed = await normaliseTitle(video.title);

  if (!parsed || !parsed.animeName) {
    console.warn('[Sync] SKIP unparseable: "' + video.title + '"');
    stats.skipped++;
    return;
  }

  console.log(
    '[Sync] Title-based [' + parsed.source + ']: "' + video.title + '"' +
    ' -> anime: "' + parsed.animeName + '"' +
    ' EP' + parsed.episodeNumber
  );

  const anime = await findOrCreateAnime(parsed.animeName, parsed.slug);
  await upsertEpisode({ anime, video, epNumber: parsed.episodeNumber, stats });
};

/**
 * findOrCreateAnime
 * ─────────────────
 * Case-insensitive lookup; creates a new Anime document if not found.
 *
 * @param {string} title
 * @param {string} slug
 * @returns {Promise<AnimeDocument>}
 */
const findOrCreateAnime = async (title, slug) => {
  // EXACT case-insensitive match only — no fuzzy matching
  let anime = await Anime.findOne({
    title: { $regex: new RegExp('^' + escapeRegex(title) + '$', 'i') },
  });

  if (anime) {
    console.log('[Sync] Match: "' + title + '" -> existing anime "' + anime.title + '" [EXACT]');
    return anime;
  }

  // NOT found — always create new, never map to another anime
  let finalSlug = slug;
  let counter   = 1;
  while (await Anime.findOne({ slug: finalSlug })) {
    finalSlug = slug + '-' + (counter++);
  }

  anime = await Anime.create({ title, slug: finalSlug, status: 'Ongoing' });
  console.log('[Sync] Created NEW anime: "' + title + '" (slug: ' + finalSlug + ')');

  // Auto-fetch metadata in background
  enrichAnimeMetadata(anime).catch((err) =>
    console.error('[MetadataService] Failed for "' + title + '": ' + err.message)
  );

  return anime;
};

/**
 * upsertEpisode
 * ─────────────
 * Checks for duplicate (by videoId OR by animeId+episodeNumber).
 * Inserts a new Episode only when no duplicate is found.
 * Also backfills the anime's poster/banner from the first video thumbnail.
 *
 * @param {{ anime, video, epNumber, stats }} options
 */
const upsertEpisode = async ({ anime, video, epNumber, stats }) => {
  try {
    const thumbnail = video.thumbnail_720_url || video.thumbnail_url || '';

    // ── Backfill anime poster/banner ──────────────────────────────────────────
    if (thumbnail && (!anime.poster || anime.poster === '')) {
      await Anime.findByIdAndUpdate(anime._id, { poster: thumbnail, banner: thumbnail });
    }

    // ── Check if episode already exists ───────────────────────────────────────
    const existing = await Episode.findOne({ videoId: video.id });

    if (existing) {
      // Update title/thumbnail in case they changed on Dailymotion;
      // also (re)add the Dailymotion entry to the sources list.
      await Episode.updateOne(
        { videoId: video.id },
        {
          $set      : { title: video.title, thumbnail },
          $addToSet : { sources: { label: 'Dailymotion', type: 'dailymotion', videoId: video.id } },
        }
      );
      stats.skipped++;
      return;
    }

    // ── Insert new episode ────────────────────────────────────────────────────
    await Episode.create({
      animeId      : anime._id,
      episodeNumber: epNumber,
      title        : video.title,
      videoId      : video.id,
      thumbnail,
      source       : 'dailymotion',
      sources      : [{ label: 'Dailymotion', type: 'dailymotion', videoId: video.id }],
    });

    console.log('[DailymotionService] Added: "' + anime.title + '" EP' + epNumber + ' — ' + video.title);
    stats.added++;

  } catch (error) {
    if (error.code === 11000) {
      // Duplicate episode number in same anime — just update title/thumb
      await Episode.updateOne(
        { animeId: anime._id, episodeNumber: epNumber },
        {
          $set      : { title: video.title, thumbnail: video.thumbnail_720_url || video.thumbnail_url || '' },
          $addToSet : { sources: { label: 'Dailymotion', type: 'dailymotion', videoId: video.id } },
        }
      );
      stats.skipped++;
      return;
    }
    console.error('[DailymotionService] Error saving "' + video.title + '": ' + error.message);
    stats.errors++;
  }
};

// ── Utility ──────────────────────────────────────────────────────────────────

/** Pause execution for `ms` milliseconds */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Escape special regex characters in a user-provided string */
const escapeRegex = (str) =>
  str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * extractEpisodeNumber
 * ────────────────────
 * Pulls the first episode number out of a video title.
 * Handles: "Episode 12", "Ep 12", "EP12", "ep.12", bare trailing number.
 * Returns null if no number found.
 *
 * @param {string} title
 * @returns {number|null}
 */
const extractEpisodeNumber = (title) => {
  if (!title) return null;

  // Pattern 1: explicit episode keyword
  const epMatch = title.match(/\b(?:episode|ep)[.\s_-]*(\d+)/i);
  if (epMatch) return parseInt(epMatch[1], 10);

  // Pattern 2: bare trailing number ("Soul Land 12" or "BTTH 5")
  const trailMatch = title.match(/(?:^|\s)(\d{1,4})\s*$/);
  if (trailMatch) return parseInt(trailMatch[1], 10);

  return null;
};

// ── Exports ──────────────────────────────────────────────────────────────────
module.exports = {
  syncVideos,
  fetchChannelVideos,
  fetchPlaylists,
  fetchPlaylistVideos,
  getAccessToken,
};
