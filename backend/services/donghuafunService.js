/**
 * donghuafunService.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Scraper for donghuafun.com (a MacCMS10 site) — imports their full donghua
 * catalog exactly the way their own site serves it (metadata only, videos
 * embedded, posters hotlinked — no files stored on our server).
 *
 * How donghuafun.com is structured:
 *   - Catalog        /index.php/vod/type/id/20.html            (type 20 = Donghua)
 *   - Anime detail   /index.php/vod/detail/id/{id}.html        (title, poster, score,
 *                    year, language, tags, description, related stars, episode list)
 *   - Watch server   /index.php/vod/play/id/{id}/sid/{sid}/nid/{nid}.html
 *                    → contains `var player_aaaa = {...}` with:
 *                        "url"  → Dailymotion video ID, Rumble short code,
 *                                 or a direct m3u8 URL (depends on the server)
 *                        "from" → server name (dailymotion / engrumble /
 *                                  indorumble / eng4kvip / indoganjing ...)
 *
 * Each anime has several SERVERS (sid), each holding episodes (nid). The
 * primary server (sid=1, "4K Ads") holds the full episode list as Dailymotion
 * video IDs; the Rumble servers (engrumble/indorumble) hold a few extra
 * Rumble embeds. We import:
 *   - sid=1 (Dailymotion)          → native Dailymotion sources  (primary)
 *   - engrumble / indorumble       → Rumble iframe sources       (extra tab)
 *   - eng4kvip / indo4kvip / gang  → direct HLS (m3u8) sources   (extra tab)
 *
 * Episodes are stored by their parsed EP number, so the site lists them in
 * ASCENDING order (EP1 → EP187), unlike donghuafun's newest-first display.
 *
 * Environment:
 *   DONGHUAFUN_ENABLED  – set to "true" to enable (skips gracefully otherwise)
 *   DONGHUAFUN_TYPE_ID  – MacCMS type id to import (default: 20 = Donghua)
 * ─────────────────────────────────────────────────────────────────────────────
 */

const axios   = require('axios');
const cheerio = require('cheerio');
const Anime   = require('../models/Anime');
const Episode = require('../models/Episode');
const { pickBestMatch } = require('../utils/titleMatch');

const DEFAULT_BASE     = 'https://donghuafun.com';
const USER_AGENT       = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const REQUEST_DELAY_MS = 250;   // polite delay between page fetches
const CONCURRENCY      = 8;     // parallel play-page fetches

// Anime-poster CDNs that must NEVER be used as an anime poster. A previous
// metadata enrichment backfilled posters from Kitsu/MyAnimeList/AniList and
// those images are often a DIFFERENT (Japanese) show — e.g. "Shattering the
// Galaxy" ended up with the poster for "Tatakae!! Iczer-1". Donghua posters
// should always come from donghuafun's own uploads / douban, so any poster
// URL from these foreign DBs is treated as "no poster".
const FOREIGN_POSTER_CDNS = /upload\.wikimedia\.org/;

/**
 * isDeadUpload
 * ─────────────
 * True when the URL is a donghuafun /upload/vod/... file dated BEFORE the
 * March 2026 site rebuild. Every pre-2026 upload 404s now (the rebuild lost
 * the old files), so those URLs must never be used as a poster.
 *   live  → https://donghuafun.com/upload/vod/20260316-1/xxx.webp
 *   dead  → https://donghuafun.com/upload/vod/20251107-1/xxx.jpg
 */
const isDeadUpload = (url) => {
  if (!url || !/donghuafun\.com\/upload\/vod\/\d{8}-\d+\//.test(url)) return false;
  const date = (url.match(/\/upload\/vod\/(\d{8})-/) || [])[1];
  return !!date && parseInt(date, 10) < 20260316;
};

// Concurrency guard — the cron fires every 15 min, but a full import takes a
// while. A second trigger while one is running simply returns early.
let _importRunning = false;

// Verified Dailymotion IDs, cached per process so one sync run never hammers
// the API for the same video twice. Deleted uploads never come back, so a
// cached "dead" stays dead for the life of the process.
const _dmAliveCache = new Map();

/**
 * isDmAlive
 * True when the Dailymotion video still exists (API returns the id).
 * Used to never attach (and to pull) Dailymotion sources that render the
 * "This video cannot be played on this site" error.
 */
const isDmAlive = async (videoId) => {
  if (_dmAliveCache.has(videoId)) return _dmAliveCache.get(videoId);
  try {
    const { data, status } = await axios.get(
      `https://api.dailymotion.com/video/${encodeURIComponent(videoId)}?fields=id`,
      { headers: { 'User-Agent': USER_AGENT }, timeout: 10000, validateStatus: () => true }
    );
    const alive = status === 200 && !!data.id;
    _dmAliveCache.set(videoId, alive);
    return alive;
  } catch (error) {
    // On API failure assume alive — never delete a working source on a hiccup.
    _dmAliveCache.set(videoId, true);
    return true;
  }
};

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Pause execution for `ms` milliseconds */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Escape special regex characters */
const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** True when the string is a MacCMS video URL */
const isVodUrl = (href) => /\/index\.php\/vod\/detail\/id\/\d+\.html/.test(href);

/** True when the string is a MacCMS play URL */
const isPlayUrl = (href) => /\/index\.php\/vod\/play\/id\/\d+\/sid\/\d+\/nid\/\d+\.html/.test(href);

/**
 * fetchWithRetry
 * ──────────────
 * GET with a browser User-Agent + a single retry on transient failures.
 *
 * @param {string} url
 * @returns {Promise<string>} HTML body
 */
const fetchWithRetry = async (url, { attempts = 3 } = {}) => {
  const get = () =>
    axios.get(url, { headers: { 'User-Agent': USER_AGENT }, timeout: 25000 });

  let lastError;
  for (let i = 0; i < attempts; i++) {
    try {
      const { data } = await get();
      return data;
    } catch (error) {
      lastError = error;
      // 404s will never succeed — don't keep hammering
      if (error.response && error.response.status === 404) break;
      await sleep(800 * (i + 1));
    }
  }
  throw lastError;
};

// Cache of resolved Dailymotion thumbnail CDN URLs (keyed by video id).
// donghuafun's play pages expose only an obfuscated Dailymotion id; the
// `www.dailymotion.com/thumbnail/video/{id}` URL 302-redirects to the real
// s1/s2.dmcdn.net CDN image. Browsers sometimes choke on that redirect chain
// (hotlink protection is flaky), so we resolve it once here and store the
// final CDN URL directly.
const _dmThumbCache = new Map();

/**
 * resolveDmThumbnail
 * ─────────────────
 * Returns a stable CDN thumbnail URL for a Dailymotion video id.
 * Falls back to the plain redirect URL when resolution fails.
 *
 * @param {string} videoId
 * @returns {Promise<string>}
 */
const resolveDmThumbnail = async (videoId) => {
  if (!videoId) return '';
  if (_dmThumbCache.has(videoId)) return _dmThumbCache.get(videoId);

  const plain = `https://www.dailymotion.com/thumbnail/video/${videoId}`;
  try {
    const res = await axios.get(plain, {
      timeout           : 20000,
      maxRedirects      : 0,
      validateStatus    : () => true,
      headers           : { 'User-Agent': USER_AGENT, Referer: 'https://donghuafun.com/' },
    });
    const loc = res.headers.location || '';
    const cdn = /^https?:\/\/s[12]\.dmcdn\.net\//.test(loc) ? loc : '';
    const resolved = cdn || plain;
    _dmThumbCache.set(videoId, resolved);
    return resolved;
  } catch (error) {
    _dmThumbCache.set(videoId, plain);
    return plain;
  }
};

/** Resolve a possibly-relative URL against the site base */
const absolute = (base, url) => {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith('//')) return `https:${url}`;
  return `${base}${url.startsWith('/') ? url : '/' + url}`;
};

/** Decode HTML entities (&amp; &#039; etc.) */
const decodeHtml = (str) => {
  if (!str) return '';
  return str
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(parseInt(n, 10)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .trim();
};

/**
 * slugify
 * ────────
 * URL-safe slug from a title.
 *
 * @param {string} title
 * @returns {string}
 */
const slugify = (title) =>
  title
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

/**
 * parseEpLabel
 * ─────────────
 * Extracts the episode number from a MacCMS episode label.
 *   "EP187"        → 187
 *   "EP205to206"   → 205
 *   "Episode 12"   → 12
 *   "EP1-4"        → 1
 *
 * @param {string} label
 * @returns {number|null}
 */
const parseEpLabel = (label) => {
  if (!label) return null;
  const m = String(label).match(/(\d+)/);
  return m ? parseInt(m[1], 10) : null;
};

// ── Catalog discovery ────────────────────────────────────────────────────────

/**
 * getCatalog
 * ───────────
 * Walks the Donghua type-listing pages and collects every vod id.
 *
 * @param {string} base
 * @param {number} typeId
 * @returns {Promise<number[]>} vod ids
 */
const getCatalog = async (base, typeId, maxPages = 20) => {
  const ids = [];
  const seen = new Set();
  const endedIds = new Set();

  for (let page = 1; page <= maxPages; page++) {
    const pageUrl = page === 1
      ? `${base}/index.php/vod/type/id/${typeId}.html`
      : `${base}/index.php/vod/type/id/${typeId}/page/${page}.html`;

    let html;
    try {
      html = await fetchWithRetry(pageUrl);
    } catch (error) {
      console.warn(`[DonghuaFunService] Failed type page ${page}: ${error.message}`);
      break;
    }

    const $ = cheerio.load(html);
    let foundOnPage = 0;

    // Check card badges for [END] / Completed status
    $('.public-list-box').each((i, el) => {
      const href = $(el).find('a[href]').first().attr('href') || '';
      if (isVodUrl(href)) {
        const m = href.match(/id\/(\d+)\.html/);
        if (m) {
          const badge = $(el).find('.public-list-prb').text().trim();
          if (/\[?\bEND\b\]?|completed/i.test(badge)) {
            endedIds.add(parseInt(m[1], 10));
          }
        }
      }
    });

    $('a[href]').each((i, el) => {
      const href = $(el).attr('href') || '';
      if (isVodUrl(href)) {
        const m = href.match(/id\/(\d+)\.html/);
        if (m && !seen.has(m[1])) {
          seen.add(m[1]);
          ids.push(parseInt(m[1], 10));
          foundOnPage++;
        }
      }
    });

    console.log(`[DonghuaFunService] Type page ${page}: +${foundOnPage} anime (total: ${ids.length})`);
    await sleep(300);

    if (foundOnPage === 0) break;   // past the last page
  }

  ids.endedIds = endedIds;
  return ids;
};

// ── Anime detail ─────────────────────────────────────────────────────────────

/**
 * scrapeAnimeDetail
 * ─────────────────
 * Extracts everything we need from one anime detail page.
 *
 * @param {string} base
 * @param {number} id
 * @returns {Promise<object|null>} anime info + episode list
 */
const scrapeAnimeDetail = async (base, id) => {
  const html = await fetchWithRetry(`${base}/index.php/vod/detail/id/${id}.html`);
  const $ = cheerio.load(html);

  const title = decodeHtml($('h1.this-desc-title').first().text());
  if (!title) {
    console.warn(`[DonghuaFunService] No title on detail page for id ${id}`);
    return null;
  }

  // ── Poster extraction ────────────────────────────────────────────────
  // donghuafun has TWO reliable poster sources:
  //   1. this-pic-bj background-image — the real per-anime poster
  //   2. og:image meta tag — always the correct poster
  //
  // IMPORTANT: We do NOT use img[data-src] fallback because those images
  // include Related Videos posters (OTHER anime), screenshots, voice-actor
  // headshots, and a shared generic placeholder — all wrong for the poster.
  const GENERIC_UPLOAD = /\/upload\/vod\/20260316-1\/1e67d540eeb160e1578cfb4d99a76d0b\.webp/;
  let poster = '';

  // Source 1: this-pic-bj background-image (the real poster)
  const picBj = $('.this-pic-bj').first();
  if (picBj.length) {
    const style = picBj.attr('style') || '';
    const bg = style.match(/url\(['"]?([^'")]+)['"]?\)/);
    if (bg && bg[1] && !GENERIC_UPLOAD.test(bg[1])) {
      poster = absolute(base, bg[1]);
    }
  }

  // Source 2: og:image meta tag (always correct)
  if (!poster) {
    const og = $('meta[property="og:image"]').attr('content') || '';
    if (og && !GENERIC_UPLOAD.test(og) && !/^data:/i.test(og)) {
      poster = absolute(base, og);
    }
  }

  // Final guards: never import a poster from a foreign anime-DB CDN (Kitsu /
  // MyAnimeList / AniList / Wikipedia) — those images often belong to a
  // completely different show — and never import a donghuafun upload that
  // predates the March 2026 rebuild (every pre-2026 file 404s). Treat both
  // as "no poster" so an existing good poster is never overwritten.
  if (poster && (FOREIGN_POSTER_CDNS.test(poster) || isDeadUpload(poster))) {
    poster = '';
  }

  // Score + year + language + completion status (inside this-desc-info spans)
  let score = 0;
  let year = null;
  let language = '';
  let isCompleted = false;
  const infoSpans = [];
  $('.this-desc-info span').each((i, el) => infoSpans.push(decodeHtml($(el).text())));
  infoSpans.forEach((txt) => {
    const s = txt.trim();
    if (/\[?\bEND\b\]?|completed/i.test(s)) isCompleted = true;
    if (/^\d(\.\d)?$/.test(s)) score = parseFloat(s);
    else if (/^\d{4}$/.test(s)) year = parseInt(s, 10);
    else if (/^[A-Za-z ]+$/.test(s) && s.length < 30) language = s;
  });
  const detailBadge = $('.this-desc-score, .this-desc-labels').text();
  if (/\[?\bEND\b\]?|completed/i.test(detailBadge)) isCompleted = true;

  // Description
  let description = '';
  const descEl = $('#height_limit.text').first();
  if (descEl.length) {
    description = descEl.text().trim().replace(/\s+/g, ' ').slice(0, 2000);
  }
  if (!description) {
    description = $('meta[name="description"]').attr('content')?.trim() || '';
  }

  // Related stars (voice actors with profile pics)
  // donghuafun's HTML uses .star-works-box (not .swiper-slide) for each actor.
  // Each box contains a <img data-src="..."> and a <span class="title"><a title="Name">.
  const actors = [];
  const actorSeen = new Set();
  $('.star-works-actor .star-works-box').each((i, el) => {
    const name = decodeHtml(
      $(el).find('span.title a').attr('title') ||
      $(el).find('span.title a').text() ||
      $(el).find('.title a').attr('title') ||
      $(el).find('.title a').text()
    );
    // Prefer data-src (lazy-loaded real image); fall back to src if it's a real URL
    let img = $(el).find('img[data-src]').attr('data-src') || '';
    if (!img || /^data:/i.test(img)) {
      img = $(el).find('img').attr('src') || '';
      if (/^data:/i.test(img)) img = '';
    }
    // Skip generic/placeholder images and anything from our own domain
    if (img && /generic|placeholder|donghuafun\.com\/upload|base64/i.test(img)) img = '';
    if (name && !actorSeen.has(name)) {
      actorSeen.add(name);
      actors.push({ name, image: img });
    }
  });

  // Episode list: every play link → { sid, nid, label }
  const episodes = [];
  $('a[href]').each((i, el) => {
    const href = $(el).attr('href') || '';
    if (isPlayUrl(href)) {
      const m = href.match(/id\/(\d+)\/sid\/(\d+)\/nid\/(\d+)\.html/);
      if (m && m[1] === String(id)) {
        const label = decodeHtml($(el).text()).trim();
        const epNumber = parseEpLabel(label);
        if (epNumber) {
          episodes.push({
            sid      : parseInt(m[2], 10),
            nid      : parseInt(m[3], 10),
            label,
            epNumber,
          });
        }
      }
    }
  });

  return { title, poster, score, year, language, description, actors, episodes, isCompleted };
};

// ── Watch server (play page) ─────────────────────────────────────────────────

/**
 * fetchPlayConfig
 * ────────────────
 * Fetches one play page and extracts the `player_aaaa` config.
 *
 * @param {string} base
 * @param {number} id
 * @param {number} sid
 * @param {number} nid
 * @returns {Promise<{ url: string, from: string, vodClass: string } | null>}
 */
const fetchPlayConfig = async (base, id, sid, nid) => {
  const html = await fetchWithRetry(
    `${base}/index.php/vod/play/id/${id}/sid/${sid}/nid/${nid}.html`
  );

  const m = html.match(/var player_[a-z0-9_]+\s*=\s*(\{.*?\})\s*;?\s*<\/script>/is) ||
            html.match(/var player_[a-z0-9_]+\s*=\s*(\{.*\})\s*(?:;|<\/script>)/is);
  if (!m) return null;

  // The captured group should now be the full JSON object.
  const raw = m[1].trim();

  let config;
  try {
    config = JSON.parse(raw);
  } catch (error) {
    return null;
  }

  return {
    url     : config.url || '',
    from    : config.from || '',
    vodClass: (config.vod_data && config.vod_data.vod_class) || '',
  };
};

/**
 * buildSourceFromPlayConfig
 * ─────────────────────────
 * Converts a play-page config into an Episode source object.
 *
 *   dailymotion    → { label: 'Dailymotion', type: 'dailymotion', videoId }
 *   engrumble/indorumble → { label: 'Rumble', type: 'iframe', videoId: embed URL }
 *   eng4kvip/...   → { label: '<Server>', type: 'video', videoId: m3u8 URL }
 *
 * @param {{ url: string, from: string }} config
 * @returns {{ label: string, type: string, videoId: string } | null}
 */
const buildSourceFromPlayConfig = (config) => {
  if (!config || !config.url) return null;
  const url = config.url.replace(/\\\//g, '/').trim();
  const from = (config.from || '').toLowerCase();

  if (from === 'dailymotion') {
    return { label: 'Dailymotion', type: 'dailymotion', videoId: url };
  }

  if (/ganjing/.test(from)) {
    return { label: from === 'engganjing' ? 'Eng Ganjing' : 'Indo Ganjing', type: 'iframe', videoId: `https://www.ganjingworld.com/embed/${url}` };
  }

  if (/rumble/.test(from)) {
    // Short code (v7c0jw8) → iframe embed
    if (!/^https?:/i.test(url)) {
      return { label: 'Rumble', type: 'iframe', videoId: `https://rumble.com/embed/${url}` };
    }
    if (/hls-vod|playlist\.m3u8/i.test(url)) {
      return { label: 'Rumble HLS', type: 'video', videoId: url };
    }
    return { label: 'Rumble', type: 'iframe', videoId: url };
  }

  if (/\.m3u8($|\?)/i.test(url)) {
    return { label: '4K HLS', type: 'video', videoId: url };
  }

  if (/^https?:/i.test(url)) {
    return { label: from || 'Server', type: 'video', videoId: url };
  }

  return { label: from || 'Server', type: 'dailymotion', videoId: url };
};

// ── DB upserts ───────────────────────────────────────────────────────────────

/**
 * findOrCreateAnime
 * ─────────────────
 * Case-insensitive lookup; creates a new Anime document if not found.
 *
 * @param {object} info  { title, poster, score, year, language, description, genres, actors }
 * @returns {Promise<AnimeDocument>}
 */
const findOrCreateAnime = async (info) => {
  let anime = null;
  if (info.donghuafunId) {
    anime = await Anime.findOne({ donghuafunId: info.donghuafunId });
  }
  if (!anime) {
    anime = await Anime.findOne({
      title: { $regex: new RegExp('^' + escapeRegex(info.title) + '$', 'i') },
    });
  }

  // Fuzzy fallback — the same show may already exist under a slightly
  // different name from donghuaworldService ("Swallowed Star – Warrior of the
  // Galaxy" vs "Swallowed Star", "Shadow Star Season 4" vs "Shadow Star 4").
  // Only used when the exact title match misses, so it can never override a
  // perfect title match. The fuzzy pick is confirmed by episode-number overlap.
  if (!anime) {
    const allAnime = await Anime.find({}).select('_id title').lean();
    const epCounts = await Episode.aggregate([
      { $group: { _id: '$animeId', eps: { $addToSet: '$episodeNumber' } } },
    ]);
    const epsByAnime = new Map(epCounts.map((r) => [r._id.toString(), r.eps]));
    allAnime.forEach((a) => { a.episodeNumbers = epsByAnime.get(a._id.toString()) || []; });

    const best = pickBestMatch(allAnime, info.title, info.episodeNumbers || []);
    if (best) anime = await Anime.findById(best._id);
  }

  if (anime) {
    const updates = {};
    if (info.poster && info.poster !== anime.poster) {
      updates.poster = info.poster;
    }
    if (!anime.description && info.description) updates.description = info.description;
    if (!anime.releaseYear && info.year) updates.releaseYear = info.year;
    if (info.score > 0 && !anime.rating) updates.rating = info.score;
    if (info.genres && info.genres.length && (!anime.genres || !anime.genres.length)) {
      updates.genres = info.genres;
    }
    if (info.actors && info.actors.length) {
      updates.actors = info.actors;
    }
    if (info.status === 'Completed' && anime.status !== 'Completed') {
      updates.status = 'Completed';
    }
    // Always keep the donghuafunId up to date
    if (info.donghuafunId && anime.donghuafunId !== info.donghuafunId) {
      updates.donghuafunId = info.donghuafunId;
    }
    if (Object.keys(updates).length) {
      await Anime.findByIdAndUpdate(anime._id, updates);
    }
    return anime;
  }

  let slug = slugify(info.title);
  let finalSlug = slug;
  let counter = 1;
  while (await Anime.findOne({ slug: finalSlug })) {
    finalSlug = `${slug}-${counter++}`;
  }

  anime = await Anime.create({
    title       : info.title,
    slug        : finalSlug,
    description : info.description || '',
    poster      : info.poster || '',
    genres      : info.genres || [],
    status      : info.status || 'Ongoing',
    releaseYear : info.year || undefined,
    rating      : info.score || 0,
    actors      : info.actors || [],
    donghuafunId: info.donghuafunId || null,
    metadataFetched: true,   // donghuafun already provides the metadata
  });

  console.log(`[DonghuaFunService] ➕ Created NEW anime: "${info.title}" (slug: ${finalSlug})`);
  return anime;
};

/**
 * upsertEpisode
 * ─────────────
 * Creates or updates one episode. When the episode already exists, the new
 * source is attached as an extra server tab (deduped by type+videoId).
 *
 * @param {{ anime, epNumber, label, source, stats }} options
 */
const upsertEpisode = async ({ anime, epNumber, label, source, stats }) => {
  const title = `${anime.title} Episode ${epNumber}`;

  let episode = await Episode.findOne({ animeId: anime._id, episodeNumber: epNumber });

  if (episode) {
    const existsIndex = (episode.sources || []).findIndex(
      (s) => s.label === source.label || (s.type === source.type && s.videoId === source.videoId)
    );
    
    if (existsIndex !== -1) {
      const existing = episode.sources[existsIndex];
      if (existing.videoId !== source.videoId) {
        episode.sources[existsIndex] = source;
        await episode.save();
        console.log(`[DonghuaFunService] 🔄 Updated "${source.label}" → "${anime.title}" EP${epNumber}`);
      }
    } else {
      episode.sources = [...(episode.sources || []), source];
      await episode.save();
      console.log(`[DonghuaFunService] 🔁 Attached "${source.label}" → "${anime.title}" EP${epNumber}`);
    }
    stats.matched++;
    return;
  }

  try {
    await Episode.create({
      animeId       : anime._id,
      episodeNumber : epNumber,
      title,
      videoId       : source.videoId,            // primary = first server seen
      source        : source.type === 'dailymotion' ? 'dailymotion' : 'scraper',
      sources       : [source],
      thumbnail     : '',                        // poster used as fallback on the frontend
    });
    console.log(`[DonghuaFunService] ➕ Added "${anime.title}" EP${epNumber} — ${source.label}`);
    stats.added++;
  } catch (error) {
    if (error.code === 11000) {
      console.log(`[DonghuaFunService] Duplicate EP${epNumber} — skipped`);
      stats.skipped++;
    } else {
      console.error(`[DonghuaFunService] Error saving EP${epNumber}: ${error.message}`);
      stats.errors++;
    }
  }
};

// ── Import body ──────────────────────────────────────────────────────────────

/**
 * processAnime
 * ────────────
 * Imports one anime: detail → all servers → episodes.
 *
 * @param {string} base
 * @param {number} id
 * @param {object} stats
 */
const processAnime = async (base, id, stats, { skipExisting = false, isEndedFromCatalog = false } = {}) => {
  const detail = await scrapeAnimeDetail(base, id);
  if (!detail) {
    stats.errors++;
    return;
  }

  // Genres + status from catalog [END] badge and play page's vod_class
  // ("action,Fantasy,martial,arts,adventure,Completed")
  let genres = [];
  let status = isEndedFromCatalog ? 'Completed' : 'Ongoing';

  const primaryEps = detail.episodes.filter((e) => e.sid === 1);
  const primaryNid = primaryEps[0] && primaryEps[0].nid;
  if (primaryNid) {
    const cfg = await fetchPlayConfig(base, id, 1, primaryNid);
    if (cfg && cfg.vodClass) {
      const parts = cfg.vodClass.split(',').map((p) => p.trim()).filter(Boolean);
      genres = parts.filter((p) => !/completed/i.test(p)).map(capitalize);
      if (/completed/i.test(cfg.vodClass)) status = 'Completed';
    }
    await sleep(REQUEST_DELAY_MS);
  }

  const anime = await findOrCreateAnime({
    title       : detail.title,
    poster      : detail.poster,
    score       : detail.score,
    year        : detail.year,
    language    : detail.language,
    description : detail.description,
    genres,
    status,
    actors      : detail.actors.slice(0, 12),
    donghuafunId: id,           // ← store the source numeric ID
    episodeNumbers: detail.episodes.map((e) => e.epNumber),  // for fuzzy matching
  });

  // Group episodes by server
  const bySid = {};
  detail.episodes.forEach((e) => {
    (bySid[e.sid] = bySid[e.sid] || []).push(e);
  });

  // We know donghuafun uses up to 7 servers (sid 1-7). The detail page HTML
  // only lists the sids it currently shows as tabs, but SOME sids may be
  // present on the site but missing from the detail-page HTML (e.g. when
  // Cloudflare blocks the detail page or a server is hidden).
  // Strategy: use the detail-page sids as the episode-number source (nid map),
  // but also probe sids 1-7 directly using nid=1 to discover hidden servers.
  const ALL_SIDS = [1, 2, 3, 4, 5, 6, 7];
  const serverOrder = [...new Set([
    ...Object.keys(bySid).map(Number),
    ...ALL_SIDS,
  ])].sort((a, b) => a - b);

  // Build a nid→epNumber map from what the detail page told us (sid=1 is
  // the canonical episode ordering). All sids share the same nid sequence.
  const nidToEp = {};
  (bySid[1] || bySid[Object.keys(bySid)[0]] || []).forEach((e) => {
    nidToEp[e.nid] = e.epNumber;
  });
  const maxNid = Math.max(...Object.values(nidToEp).map(Number), 0);

  // In incremental mode (skipExisting), preload existing episodes for this anime
  // in ONE query so we only fetch play pages for NEW / missing episodes (plus
  // the newest 3 episodes in case a new mirror server was just uploaded).
  let existingEpMap = null;
  let freshCutoff = 0;
  if (skipExisting) {
    const existingEps = await Episode.find({ animeId: anime._id })
      .select('episodeNumber sources')
      .lean();
    existingEpMap = new Map(existingEps.map((e) => [e.episodeNumber, e.sources || []]));
    const maxEpNumber = Math.max(...detail.episodes.map((e) => e.epNumber || 0), 0);
    freshCutoff = maxEpNumber - 2;
  }

  const addedBefore = stats.added;

  // For each server, fetch its play pages (concurrently within the anime)
  for (const sid of serverOrder) {
    // Use the detail-page episode list for known sids; for unknown sids,
    // probe nid 1..maxNid directly.
    let eps = (bySid[sid] || []).length > 0
      ? bySid[sid].sort((a, b) => a.nid - b.nid)
      : Object.entries(nidToEp).map(([nid, epNum]) => ({
          sid, nid: Number(nid), label: `${epNum}`, epNumber: epNum,
        })).sort((a, b) => a.nid - b.nid);

    if (skipExisting && existingEpMap) {
      const beforeCount = eps.length;
      eps = eps.filter((ep) => {
        if (ep.epNumber >= freshCutoff) return true;
        const srcs = existingEpMap.get(ep.epNumber);
        if (!srcs || srcs.length === 0) return true;
        // Skip if we already have at least one DonghuaFun source on this older episode
        const hasDfSource = srcs.some((s) => s.label !== 'Dailymotion World');
        return !hasDfSource;
      });
      stats.skipped += (beforeCount - eps.length);
    }

    if (eps.length === 0) continue;
    stats.episodes += eps.length;

    // Small concurrency pool per server
    let cursor = 0;
    const worker = async () => {
      while (cursor < eps.length) {
        const ep = eps[cursor++];
        try {
          const cfg = await fetchPlayConfig(base, id, sid, ep.nid);
          const source = cfg ? buildSourceFromPlayConfig(cfg) : null;
          // Skip empty sources (sid doesn't have this episode)
          if (source && source.videoId) {
            // If source is a dead Dailymotion upload, only pull it if other working sources exist;
            // never strip an episode into an empty sources array.
            if (source.type === 'dailymotion') {
              const alive = await isDmAlive(source.videoId);
              if (!alive) {
                const existingEp = await Episode.findOne({ animeId: anime._id, episodeNumber: ep.epNumber });
                if (existingEp && existingEp.sources && existingEp.sources.length > 1) {
                  await Episode.updateOne(
                    { animeId: anime._id, episodeNumber: ep.epNumber },
                    { $pull: { sources: { type: 'dailymotion', videoId: source.videoId } } }
                  );
                }
                stats.skipped++;
                continue;
              }
            }
            await upsertEpisode({ anime, epNumber: ep.epNumber, label: ep.label, source, stats });
          } else {
            stats.skipped++;
          }
        } catch (error) {
          console.error(`[DonghuaFunService] Play page error (sid ${sid}, nid ${ep.nid}): ${error.message}`);
          stats.errors++;
        }
        await sleep(REQUEST_DELAY_MS);
      }
    };

    const workers = Array.from({ length: Math.min(CONCURRENCY, eps.length) }, worker);
    await Promise.all(workers);
  }

  // Backfill episode thumbnails from Dailymotion (hotlinked, no storage).
  // Resolves each DM id to its stable s1/s2.dmcdn.net CDN URL so browsers
  // load the real unique image instead of failing on the redirect chain.
  try {
    const dbEps = await Episode.find({ animeId: anime._id, thumbnail: '' }).lean();
    for (const ep of dbEps) {
      const dmSource = (ep.sources || []).find((s) => s.type === 'dailymotion');
      if (dmSource) {
        const thumb = await resolveDmThumbnail(dmSource.videoId);
        await Episode.updateOne({ _id: ep._id }, { thumbnail: thumb });
      } else if (!ep.thumbnail && anime.poster) {
        await Episode.updateOne({ _id: ep._id }, { thumbnail: anime.poster });
      }
    }
  } catch (error) {
    console.warn(`[DonghuaFunService] Thumbnail backfill error: ${error.message}`);
  }

  // Safety guard: if brand-new episodes were just added and catalog does NOT say [END],
  // ensure the anime is marked Ongoing (never stuck as Completed).
  if (stats.added > addedBefore && !isEndedFromCatalog && anime.status === 'Completed') {
    await Anime.updateOne({ _id: anime._id }, { $set: { status: 'Ongoing' } });
  }

  stats.anime++;
  console.log(
    `[DonghuaFunService] ✅ ${detail.title} — ${detail.episodes.length} links, ` +
    `${stats.anime}/${stats.totalAnime} anime done`
  );
};

/** Capitalize first letter of each word */
const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// ── Main entry point ─────────────────────────────────────────────────────────

/**
 * syncDonghuaFun
 * ──────────────
 * Imports donghuafun.com's full Donghua catalog into the DB.
 *
 * @param {object} [options]
 * @param {number} [options.maxAnime=Infinity]  Ceiling on anime to process
 * @returns {Promise<object>} stats
 */
const syncDonghuaFun = async ({ maxAnime = Infinity, maxPages = 5, skipExisting } = {}) => {
  const shouldSkipExisting = skipExisting !== undefined ? skipExisting : maxPages <= 10;
  const stats = {
    anime: 0, totalAnime: 0, episodes: 0,
    added: 0, matched: 0, skipped: 0, errors: 0,
  };

  const base = (process.env.DONGHUAFUN_BASE || DEFAULT_BASE).replace(/\/+$/, '');
  const typeId = parseInt(process.env.DONGHUAFUN_TYPE_ID || '20', 10);

  if (process.env.DONGHUAFUN_ENABLED !== 'true') {
    console.log('[DonghuaFunService] DONGHUAFUN_ENABLED != "true" — skipping. (Set it to "true" in .env to enable.)');
    return stats;
  }

  if (_importRunning) {
    console.log('[DonghuaFunService] Import already in progress — skipping this trigger.');
    return stats;
  }
  _importRunning = true;

  try {
    console.log('\n' + '─'.repeat(60));
    console.log(`[DonghuaFunService] Sync started at ${new Date().toLocaleString()}`);
    console.log(`[DonghuaFunService] Source: ${base} | Type: ${typeId} | Max pages: ${maxPages} | Max anime: ${maxAnime}`);
    console.log('─'.repeat(60));

    const ids = await getCatalog(base, typeId, maxPages);
    const toProcess = ids.slice(0, maxAnime);
    stats.totalAnime = toProcess.length;
    console.log(`[DonghuaFunService] Catalog: ${ids.length} anime found — importing ${toProcess.length}`);

    for (const id of toProcess) {
      try {
        const isEndedFromCatalog = Boolean(ids.endedIds && ids.endedIds.has(id));
        await processAnime(base, id, stats, { skipExisting: shouldSkipExisting, isEndedFromCatalog });
      } catch (error) {
        console.error(`[DonghuaFunService] Anime ${id} failed: ${error.message}`);
        stats.errors++;
      }
      await sleep(200);
    }

    console.log(
      `\n[DonghuaFunService] Done | Anime: ${stats.anime}/${stats.totalAnime}` +
      ` | Episode links: ${stats.episodes} | Added: ${stats.added}` +
      ` | Matched: ${stats.matched} | Skipped: ${stats.skipped} | Errors: ${stats.errors}`
    );
    console.log('─'.repeat(60) + '\n');
  } finally {
    _importRunning = false;
  }

  return stats;
};

module.exports = { syncDonghuaFun, getCatalog, scrapeAnimeDetail, fetchPlayConfig, buildSourceFromPlayConfig, isDmAlive };
