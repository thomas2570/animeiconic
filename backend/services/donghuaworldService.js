/**
 * donghuaworldService.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Importer for donghuaworld.com — a WordPress site (NOT MacCMS) where each
 * EPISODE is its own post page containing a Dailymotion iframe:
 *
 *   https://donghuaworld.com/{anime-slug}-episode-{N}-.../
 *     → <iframe src="https://geo.dailymotion.com/player/x19frc.html?video=ID">
 *
 * Structure:
 *   - Catalog       /anime/?status=&type=&order=update   (+ /anime/page/N/)
 *   - Anime detail  /anime/{slug}/                       (title, poster, the
 *                    list of episode-post links)
 *   - Episode post  /{slug}-episode-{N}-.../             (Dailymotion iframe)
 *
 * The two sites share GLOBAL episode numbers for the same show (Swallowed Star
 * EP237 on donghuafun == EP237 on donghuaworld), so episodes are matched by
 * number. Anime are matched by FUZZY TITLE (see utils/titleMatch.js) so
 * "Swallowed Star – Warrior of the Galaxy" binds to our existing
 * "Swallowed Star" record, and both Dailymotion servers become available as
 * separate tabs on the same episode — exactly like the Rumble/Ganjing servers.
 *
 * Environment:
 *   DONGHUAWORLD_ENABLED  – set to "true" to enable
 *   DONGHUAWORLD_BASE     – default https://donghuaworld.com
 * ─────────────────────────────────────────────────────────────────────────────
 */

const axios   = require('axios');
const Anime   = require('../models/Anime');
const Episode = require('../models/Episode');
const { pickBestMatch, normalizeTitle } = require('../utils/titleMatch');

const DEFAULT_BASE     = 'https://donghuaworld.com';
const USER_AGENT       = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const REQUEST_DELAY_MS = 250;   // polite delay between page fetches
const MAX_CATALOG_PAGES = 60;   // safety cap on catalog pagination

// Source label — MUST differ from donghuafun's "Dailymotion" so both servers
// coexist as separate tabs instead of replacing each other.
const SOURCE_LABEL = 'Dailymotion World';

let _importRunning = false;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Decode HTML entities (&amp; &#8211; &#039; etc.) */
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

const slugify = (title) =>
  title
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

/** GET with browser UA + a single retry on transient failures */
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
      if (error.response && error.response.status === 404) break;
      await sleep(800 * (i + 1));
    }
  }
  throw lastError;
};

// ── Catalog discovery ────────────────────────────────────────────────────────

/**
 * getCatalog
 * Walks the /anime/ listing pages (ordered by update) collecting every
 * anime detail URL.
 *
 * @param {string} base
 * @returns {Promise<string[]>} anime detail URLs
 */
const getCatalog = async (base, maxPages = MAX_CATALOG_PAGES) => {
  const urls = [];
  const seen = new Set();

  for (let page = 1; page <= maxPages; page++) {
    const pageUrl = page === 1
      ? `${base}/anime/?status=&type=&order=update`
      : `${base}/anime/page/${page}/`;

    let html;
    try {
      html = await fetchWithRetry(pageUrl);
    } catch (error) {
      console.warn(`[DonghuaWorldService] Failed catalog page ${page}: ${error.message}`);
      break;
    }

    // /anime/{slug}/ detail links (exclude pagination / feed / list-mode)
    const found = [];
    const re = /href="(https:\/\/donghuaworld\.com\/anime\/[a-z0-9-]+\/)"/g;
    let m;
    while ((m = re.exec(html)) !== null) {
      const url = m[1].replace(/\/$/, '');
      if (/\/anime\/(page|feed|list-mode)/.test(url)) continue;
      if (!seen.has(url)) {
        seen.add(url);
        urls.push(url);
        found.push(url);
      }
    }

    console.log(`[DonghuaWorldService] Catalog page ${page}: +${found.length} anime (total: ${urls.length})`);
    await sleep(300);

    // No new links on this page → past the last page
    if (found.length === 0) break;
  }

  return urls;
};

// ── Anime detail ─────────────────────────────────────────────────────────────

/**
 * scrapeAnimeDetail
 * Extracts title, poster, description and the list of episode-post links from
 * one anime page.
 *
 * @param {string} url anime detail URL
 * @returns {Promise<object|null>} { title, poster, description, episodes:[{epNumber, url}] }
 */
const scrapeAnimeDetail = async (url) => {
  const html = await fetchWithRetry(url);

  // Title — H1, falling back to <title> minus the site suffix
  let title = '';
  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  if (h1) title = decodeHtml(h1[1].replace(/<[^>]+>/g, ''));
  if (!title) {
    const t = html.match(/<title>([^<]+)<\/title>/i);
    if (t) title = decodeHtml(t[1]).replace(/\s*-\s*Donghua World.*$/i, '');
  }
  title = title.replace(/\s+/g, ' ').trim();
  if (!title) {
    console.warn(`[DonghuaWorldService] No title on anime page ${url}`);
    return null;
  }

  // Poster — og:image
  let poster = (html.match(/<meta property="og:image" content="([^"]+)"/i) || [])[1] || '';
  if (poster && poster.startsWith('//')) poster = `https:${poster}`;

  // Description — generic site blurb is useless; try the og:description or a
  // synopsis block, but don't sweat it (donghuafun fills descriptions for
  // matched anime).
  let description = (html.match(/<meta property="og:description" content="([^"]+)"/i) || [])[1] || '';
  description = decodeHtml(description).replace(/\s+/g, ' ').trim().slice(0, 2000);
  if (description && /best website to watch/i.test(description)) description = '';

  // Episode posts — /{slug}-episode-{N}-.../
  const episodes = [];
  const seenEp = new Set();
  const re = /href="(https:\/\/donghuaworld\.com\/[a-z0-9-]+-episode-(\d+)-[^"]*)"/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const epNumber = parseInt(m[2], 10);
    if (!epNumber || seenEp.has(epNumber)) continue;
    seenEp.add(epNumber);
    episodes.push({ epNumber, url: m[1] });
  }

  // Status detection ("Status: Completed" / "Completed" in info block)
  const isCompleted = /Status\s*:?\s*<\/[^>]+>\s*Completed|Status:\s*Completed/i.test(html);
  const status = isCompleted ? 'Completed' : 'Ongoing';

  // Descending (newest first) like the site
  episodes.sort((a, b) => b.epNumber - a.epNumber);

  return { title, poster, description, status, episodes };
};

// ── Episode post (Dailymotion ID) ────────────────────────────────────────────

/**
 * scrapeEpisodePost
 * Fetches one episode post and extracts the Dailymotion video ID from its
 * embed iframe (geo.dailymotion.com/player/xxx.html?video=ID).
 *
 * @param {string} url episode post URL
 * @returns {Promise<string|null>} Dailymotion video ID
 */
const scrapeEpisodePost = async (url) => {
  const html = await fetchWithRetry(url);

  const patterns = [
    /geo\.dailymotion\.com\/player\/[^"']*?video=([a-zA-Z0-9]+)/i,
    /dailymotion\.com\/embed\/video\/([a-zA-Z0-9]+)/i,
    /dailymotion\.com\/video\/([a-zA-Z0-9]+)/i,
    /dai\.ly\/([a-zA-Z0-9]+)/i,
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m && m[1]) return m[1];
  }
  return null;
};

// ── DB upserts ───────────────────────────────────────────────────────────────

const slugify = (title) =>
  String(title || '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

/**
 * findAnime
 * Matches by donghuaworldId, exact title, or fuzzy title (season/subtitle/3D/spaceless
 * normalisation + episode-overlap) against every anime currently in the DB.
 * Creates a new Anime document only when truly absent (so new donghuas on
 * DonghuaWorld are added without creating duplicates).
 *
 * @param {object} info  { title, poster, description, status, episodeNumbers, donghuaworldId }
 * @param {Array}  allAnime  [{ _id, title, slug, poster, episodeNumbers: number[] }]
 * @returns {Promise<object|null>} Anime document or null
 */
const findAnime = async (info, allAnime) => {
  // 1. Existing donghuaworldId match
  let anime = null;
  if (info.donghuaworldId) {
    anime = await Anime.findOne({ donghuaworldId: info.donghuaworldId });
  }

  // 2. Exact match (case-insensitive)
  if (!anime) {
    anime = await Anime.findOne({
      title: { $regex: new RegExp('^' + info.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i') },
    });
  }

  // 3. Fuzzy match
  if (!anime) {
    const best = pickBestMatch(allAnime, info.title, info.episodeNumbers || []);
    if (best) anime = await Anime.findById(best._id);
  }

  if (anime) {
    const updates = {};
    if (!anime.poster && info.poster) updates.poster = info.poster;
    if (!anime.description && info.description) updates.description = info.description;
    if (info.donghuaworldId && anime.donghuaworldId !== info.donghuaworldId) {
      updates.donghuaworldId = info.donghuaworldId;
    }
    if (info.status === 'Completed' && anime.status !== 'Completed') {
      updates.status = 'Completed';
    }
    if (Object.keys(updates).length) {
      await Anime.findByIdAndUpdate(anime._id, updates);
    }
    return anime;
  }

  // Create new Anime record so brand-new donghuas on DonghuaWorld appear automatically
  const baseSlug = slugify(info.title) || `donghua-${Date.now()}`;
  let finalSlug = baseSlug;
  let counter = 1;
  while (await Anime.findOne({ slug: finalSlug })) {
    finalSlug = `${baseSlug}-${counter++}`;
  }

  anime = await Anime.create({
    title         : info.title,
    slug          : finalSlug,
    description   : info.description || '',
    poster        : info.poster || '',
    status        : info.status || 'Ongoing',
    donghuaworldId: info.donghuaworldId || undefined,
  });

  allAnime.push({
    _id           : anime._id,
    title         : anime.title,
    slug          : anime.slug,
    poster        : anime.poster,
    episodeNumbers: info.episodeNumbers || [],
  });

  console.log(`[DonghuaWorldService] ➕ Created NEW anime: "${info.title}" (slug: ${finalSlug}, status: ${anime.status})`);
  return anime;
};

/**
 * upsertEpisode
 * Creates the episode if missing; otherwise attaches the source as an extra
 * server tab (deduped by label + videoId). First source seen wins `videoId`.
 *
 * @param {{ anime, epNumber, source, stats }} options
 */
const upsertEpisode = async ({ anime, epNumber, source, stats }) => {
  const title = `${anime.title} Episode ${epNumber}`;

  let episode = await Episode.findOne({ animeId: anime._id, episodeNumber: epNumber });

  if (episode) {
    const exists = (episode.sources || []).some(
      (s) => s.label === source.label || (s.type === source.type && s.videoId === source.videoId)
    );
    if (!exists) {
      episode.sources = [...(episode.sources || []), source];
      await episode.save();
      console.log(`[DonghuaWorldService] 🔁 Attached "${source.label}" → "${anime.title}" EP${epNumber}`);
    }
    stats.matched++;
    return;
  }

  try {
    await Episode.create({
      animeId       : anime._id,
      episodeNumber : epNumber,
      title,
      videoId       : source.videoId,
      source        : 'scraper',
      sources       : [source],
    });
    console.log(`[DonghuaWorldService] ➕ Added "${anime.title}" EP${epNumber} — ${source.label}`);
    stats.added++;
  } catch (error) {
    if (error.code === 11000) {
      console.log(`[DonghuaWorldService] Duplicate EP${epNumber} — skipped`);
      stats.skipped++;
    } else {
      console.error(`[DonghuaWorldService] Error saving EP${epNumber}: ${error.message}`);
      stats.errors++;
    }
  }
};

// ── Per-anime import ─────────────────────────────────────────────────────────

/**
 * processAnime
 * Imports one anime: detail → each episode post → Dailymotion source.
 *
 * @param {string} base
 * @param {string} url   anime detail URL
 * @param {Array}  allAnime
 * @param {object} stats
 */
const processAnime = async (base, url, allAnime, stats) => {
  const detail = await scrapeAnimeDetail(url);
  if (!detail) {
    stats.errors++;
    return;
  }

  const episodeNumbers = detail.episodes.map((e) => e.epNumber);
  // "swallowed-star" from https://donghuaworld.com/anime/swallowed-star/
  const dwSlug = (url.match(/\/anime\/([a-z0-9-]+)\/?$/i) || [])[1] || null;
  const anime = await findAnime(
    { title: detail.title, poster: detail.poster, description: detail.description, status: detail.status, episodeNumbers, donghuaworldId: dwSlug },
    allAnime
  );

  if (!anime) {
    stats.skipped++;
    return;
  }

  if (!detail.episodes.length) {
    console.log(`[DonghuaWorldService] ⏭  "${detail.title}" — no episode posts on page`);
    return;
  }

  stats.episodes += detail.episodes.length;

  // Preload all existing episode numbers that already have SOURCE_LABEL in ONE query
  const existingEps = await Episode.find({
    animeId: anime._id,
    'sources.label': SOURCE_LABEL,
  }).select('episodeNumber').lean();
  const hasDwSet = new Set(existingEps.map((e) => e.episodeNumber));

  for (const ep of detail.episodes) {
    if (hasDwSet.has(ep.epNumber)) {
      stats.skipped++;
      continue;
    }

    try {
      const videoId = await scrapeEpisodePost(ep.url);
      if (videoId) {
        await upsertEpisode({
          anime,
          epNumber: ep.epNumber,
          source  : { label: SOURCE_LABEL, type: 'dailymotion', videoId },
          stats,
        });
      } else {
        stats.skipped++;
      }
    } catch (error) {
      console.error(`[DonghuaWorldService] Episode post error (EP${ep.epNumber}): ${error.message}`);
      stats.errors++;
    }
    await sleep(REQUEST_DELAY_MS);
  }

  stats.anime++;
  console.log(
    `[DonghuaWorldService] ✅ ${detail.title} — ${detail.episodes.length} episode posts, ` +
    `${stats.anime}/${stats.totalAnime} anime done`
  );
};

// ── Main entry point ─────────────────────────────────────────────────────────

/**
 * syncDonghuaWorld
 * Imports donghuaworld.com's Donghua catalog into the DB, attaching each
 * episode's Dailymotion source to the matching existing episode (or creating
 * a new anime/episode when this site has it first).
 *
 * @param {object} [options]
 * @param {number} [options.maxAnime=Infinity]  Ceiling on anime to process
 * @returns {Promise<object>} stats
 */
const syncDonghuaWorld = async ({ maxAnime = Infinity, maxPages = 3 } = {}) => {
  const stats = {
    anime: 0, totalAnime: 0, episodes: 0,
    added: 0, matched: 0, skipped: 0, errors: 0,
  };

  const base = (process.env.DONGHUAWORLD_BASE || DEFAULT_BASE).replace(/\/+$/, '');

  if (process.env.DONGHUAWORLD_ENABLED !== 'true') {
    console.log('[DonghuaWorldService] DONGHUAWORLD_ENABLED != "true" — skipping. (Set it to "true" in .env to enable.)');
    return stats;
  }

  if (_importRunning) {
    console.log('[DonghuaWorldService] Import already in progress — skipping this trigger.');
    return stats;
  }
  _importRunning = true;

  try {
    console.log('\n' + '─'.repeat(60));
    console.log(`[DonghuaWorldService] Sync started at ${new Date().toLocaleString()}`);
    console.log(`[DonghuaWorldService] Source: ${base} | Max pages: ${maxPages} | Max anime: ${maxAnime}`);
    console.log('─'.repeat(60));

    // Preload all anime + their episode numbers once — used for fuzzy matching.
    const allAnime = await Anime.find({}).select('_id title slug poster').lean();
    const epCounts = await Episode.aggregate([
      { $group: { _id: '$animeId', eps: { $addToSet: '$episodeNumber' } } },
    ]);
    const epsByAnime = new Map(epCounts.map((r) => [r._id.toString(), r.eps]));
    allAnime.forEach((a) => {
      a.episodeNumbers = epsByAnime.get(a._id.toString()) || [];
    });

    const urls = await getCatalog(base, maxPages);
    const toProcess = urls.slice(0, maxAnime);
    stats.totalAnime = toProcess.length;
    console.log(`[DonghuaWorldService] Catalog: ${urls.length} anime found — importing ${toProcess.length}`);

    for (const url of toProcess) {
      try {
        await processAnime(base, url, allAnime, stats);
      } catch (error) {
        console.error(`[DonghuaWorldService] Anime ${url} failed: ${error.message}`);
        stats.errors++;
      }
      await sleep(200);
    }

    console.log(
      `\n[DonghuaWorldService] Done | Anime: ${stats.anime}/${stats.totalAnime}` +
      ` | Episodes: ${stats.episodes} | Added: ${stats.added}` +
      ` | Matched: ${stats.matched} | Skipped: ${stats.skipped} | Errors: ${stats.errors}`
    );
    console.log('─'.repeat(60) + '\n');
  } finally {
    _importRunning = false;
  }

  return stats;
};

module.exports = { syncDonghuaWorld, getCatalog, scrapeAnimeDetail, scrapeEpisodePost };
