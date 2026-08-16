/**
 * donghuastreamService.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Per-page scraper for donghuastream.org — imports their episode catalog
 * without touching the Dailymotion channel API (their videos are unlisted,
 * so they never show up in the public channel listing).
 *
 * Strategy (mirrors luciferdonghua's model — metadata only, no files stored):
 *   1. Read the WordPress sitemap index  →  post-sitemap1..N.xml
 *   2. Collect every episode URL  (slugs contain "-episode-")
 *   3. Fetch each episode page and extract:
 *        - title          <h1 class="entry-title">
 *        - embed          iframe[data-litespeed-src]  (host varies:
 *                         Dailymotion / Rumble / streamplay)
 *        - thumbnail      og:image
 *   4. Parse the title (same parser/AI as the Dailymotion sync) → anime+ep
 *   5. Find or create the anime, then upsert the episode:
 *        - existing anime+episode  → attach the source as an EXTRA server
 *          tab (e.g. DonghuaStream alongside your Dailymotion source)
 *        - missing                  → create the anime + episode
 *
 * Environment:
 *   DONGHUASTREAM_SITEMAP  – sitemap index URL (default: donghuastream.org)
 *   DONGHUASTREAM_ENABLED  – set to "true" to enable (skips gracefully otherwise)
 * ─────────────────────────────────────────────────────────────────────────────
 */

const axios   = require('axios');
const cheerio = require('cheerio');
const Anime   = require('../models/Anime');
const Episode = require('../models/Episode');
const { normaliseTitle } = require('./aiTitleService');
const { enrichAnimeMetadata } = require('./animeMetadataService');

const DEFAULT_BASE     = 'https://donghuastream.org';
const USER_AGENT       = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const REQUEST_DELAY_MS = 400;   // polite rate limiting between page fetches
const SITEMAP_LIMIT    = 40;    // ceiling on post-sitemapN.xml files scanned

// Concurrency guard — the cron fires every 15 min, but a full import takes
// 1-2 hours. A second trigger while one is running simply returns early.
let _importRunning = false;

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Pause execution for `ms` milliseconds */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Escape special regex characters */
const escapeRegex = (str) =>
  str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * fetchWithRetry
 * ──────────────
 * GET with a browser User-Agent + a single retry on transient failures.
 *
 * @param {string} url
 * @returns {Promise<string>} HTML body
 */
const fetchWithRetry = async (url) => {
  const get = () =>
    axios.get(url, { headers: { 'User-Agent': USER_AGENT }, timeout: 20000 });

  try {
    const { data } = await get();
    return data;
  } catch (error) {
    await sleep(800);
    const { data } = await get();
    return data;
  }
};

/**
 * getSitemapIndex
 * ────────────────
 * Returns the list of post-sitemap URLs from the sitemap index.
 *
 * @param {string} baseUrl
 * @returns {Promise<string[]>}
 */
const getSitemapIndex = async (baseUrl) => {
  const indexUrl = `${baseUrl}/sitemap_index.xml`;
  const html = await fetchWithRetry(indexUrl);

  const $ = cheerio.load(html, { xmlMode: true });
  const locs = [];
  $('loc').each((i, el) => locs.push($(el).text().trim()));

  const postSitemaps = locs.filter((l) => /post-sitemap\d+\.xml/i.test(l));
  console.log(`[DonghuaStreamService] Sitemap index: ${postSitemaps.length} post sitemap(s) found.`);
  return postSitemaps;
};

/**
 * collectEpisodeUrls
 * ──────────────────
 * Crawls post sitemaps and collects every episode-page URL.
 *
 * @param {string} baseUrl
 * @param {object} [options]
 * @param {number} [options.maxSitemaps=SITEMAP_LIMIT]
 * @param {number} [options.maxEpisodes=Infinity]  Stop once this many URLs collected
 * @returns {Promise<string[]>}
 */
const collectEpisodeUrls = async (baseUrl, { maxSitemaps = SITEMAP_LIMIT, maxEpisodes = Infinity } = {}) => {
  const sitemaps = (await getSitemapIndex(baseUrl)).slice(0, maxSitemaps);
  const urls = [];
  const seen = new Set();

  for (const sitemapUrl of sitemaps) {
    try {
      const html = await fetchWithRetry(sitemapUrl);
      const $ = cheerio.load(html, { xmlMode: true });
      let addedFromThis = 0;

      $('loc').each((i, el) => {
        if (urls.length >= maxEpisodes) return; // honor the ceiling per-URL
        const loc = $(el).text().trim();
        if (/episode/i.test(loc) && !seen.has(loc)) {
          seen.add(loc);
          urls.push(loc);
          addedFromThis++;
        }
      });

      console.log(`[DonghuaStreamService]   ${sitemapUrl.split('/').pop()}: +${addedFromThis} episode(s) (total: ${urls.length})`);
      await sleep(300);

      if (urls.length >= maxEpisodes) {
        console.log(`[DonghuaStreamService] Reached maxEpisodes ceiling (${maxEpisodes}).`);
        break;
      }
    } catch (error) {
      console.warn(`[DonghuaStreamService] Failed reading sitemap ${sitemapUrl}: ${error.message}`);
    }
  }

  return urls;
};

/**
 * extractEmbedUrl
 * ────────────────
 * Pulls the video embed URL from an episode page.
 * The player iframe is lazily loaded via `data-litespeed-src`.
 *
 * @param {cheerio.CheerioAPI} $
 * @returns {string|null}
 */
const extractEmbedUrl = ($) => {
  const iframe = $('iframe[data-litespeed-src]').first();
  const src = iframe.attr('data-litespeed-src') || '';
  return src.trim() || null;
};

/**
 * classifyEmbed
 * ──────────────
 * Converts a raw embed URL into a source object for the Episode model.
 *
 *   Dailymotion  geo.dailymotion.com/player/...?video=XXXX
 *                → { label: 'DonghuaStream', type: 'dailymotion', videoId: XXXX }
 *   Rumble       rumble.com/embed/vXXXX/...
 *                → { label: 'Rumble',        type: 'iframe', videoId: <url> }
 *   Streamplay   play.streamplay.co.in/embed/<uuid>
 *                → { label: 'Streamplay',    type: 'iframe', videoId: <url> }
 *
 * Returns null when the embed is not usable.
 *
 * @param {string} embedUrl
 * @returns {{ label: string, type: string, videoId: string, primaryVideoId?: string } | null}
 */
const classifyEmbed = (embedUrl) => {
  if (!embedUrl) return null;
  const url = embedUrl.startsWith('//') ? `https:${embedUrl}` : embedUrl;

  // Dailymotion: extract the raw video ID so the player can embed it natively
  const dmMatch = url.match(/[?&]video=([A-Za-z0-9_-]+)/i);
  if (dmMatch) {
    return {
      label          : 'DonghuaStream',
      type           : 'dailymotion',
      videoId        : dmMatch[1],
      primaryVideoId : dmMatch[1],
    };
  }

  if (/rumble\.com/i.test(url)) {
    return { label: 'Rumble', type: 'iframe', videoId: url };
  }

  if (/streamplay|play\.streamplay/i.test(url)) {
    return { label: 'Streamplay', type: 'iframe', videoId: url };
  }

  // Unknown host — store as a generic iframe embed anyway
  return { label: 'Embed', type: 'iframe', videoId: url };
};

/**
 * parseEpisodePage
 * ─────────────────
 * Extracts { title, embedUrl, thumbnail } from one episode page.
 *
 * @param {string} pageUrl
 * @returns {Promise<{ title: string, embedUrl: string|null, thumbnail: string } | null>}
 */
const parseEpisodePage = async (pageUrl) => {
  const html = await fetchWithRetry(pageUrl);
  const $ = cheerio.load(html);

  const title =
    $('h1.entry-title').first().text().trim() ||
    $('meta[property="og:title"]').attr('content')?.trim() ||
    $('title').first().text().trim();

  const thumbnail =
    $('meta[property="og:image"]').attr('content')?.trim() || '';

  return { title, embedUrl: extractEmbedUrl($), thumbnail };
};

/**
 * findOrCreateAnime
 * ─────────────────
 * Case-insensitive lookup; creates a new Anime document if not found.
 * (Same behaviour as the Dailymotion sync.)
 *
 * @param {string} title
 * @param {string} slug
 * @returns {Promise<AnimeDocument>}
 */
const findOrCreateAnime = async (title, slug) => {
  let anime = await Anime.findOne({
    title: { $regex: new RegExp('^' + escapeRegex(title) + '$', 'i') },
  });

  if (anime) return anime;

  let finalSlug = slug;
  let counter = 1;
  while (await Anime.findOne({ slug: finalSlug })) {
    finalSlug = slug + '-' + (counter++);
  }

  anime = await Anime.create({ title, slug: finalSlug, status: 'Ongoing' });
  console.log(`[DonghuaStreamService] Created NEW anime: "${title}" (slug: ${finalSlug})`);

  enrichAnimeMetadata(anime).catch((err) =>
    console.error(`[MetadataService] Failed for "${title}": ${err.message}`)
  );

  return anime;
};

/**
 * upsertEpisode
 * ─────────────
 * Finds an existing episode (anime + episode number) and attaches the source,
 * or creates a new episode when none exists.
 *
 * @param {{ anime, parsed, source, thumbnail, title, pageUrl, stats }} options
 */
const upsertEpisode = async ({ anime, parsed, source, thumbnail, title, pageUrl, stats }) => {
  const epNumber = parsed.episodeNumber;

  let episode = await Episode.findOne({ animeId: anime._id, episodeNumber: epNumber });

  if (episode) {
    // Attach as an extra server tab — never replace the primary.
    // Match on (type + videoId) so the same video under a different label
    // (e.g. already synced from Dailymotion) is not duplicated.
    const exists = (episode.sources || []).some(
      (s) => s.type === source.type && s.videoId === source.videoId
    );
    if (!exists) {
      episode.sources = [...(episode.sources || []), source];
      if (!episode.thumbnail && thumbnail) episode.thumbnail = thumbnail;
      await episode.save();
      console.log(`[DonghuaStreamService] ✅ Attached "${source.label}" to "${anime.title}" EP${epNumber}`);
    } else {
      console.log(`[DonghuaStreamService] Already attached: "${anime.title}" EP${epNumber}`);
    }
    stats.matched++;
    return;
  }

  // ── New episode ──────────────────────────────────────────────────────────
  // `videoId` is required + unique on the model, so non-Dailymotion embeds
  // use the full embed URL as the key (unique per page). The watch page
  // prefers the `sources` array anyway, so the player still works.
  const sources = [source];
  const primaryVideoId = source.primaryVideoId || source.videoId || `embed:${pageUrl}`;

  try {
    await Episode.create({
      animeId       : anime._id,
      episodeNumber : epNumber,
      title,
      videoId       : primaryVideoId,
      thumbnail,
      source        : source.primaryVideoId ? 'dailymotion' : 'scraper',
      sources,
    });
    console.log(`[DonghuaStreamService] ➕ Added "${anime.title}" EP${epNumber} — ${title}`);
    stats.added++;
  } catch (error) {
    if (error.code === 11000) {
      console.log(`[DonghuaStreamService] Duplicate episode number — skipped ${title}`);
      stats.skipped++;
    } else {
      console.error(`[DonghuaStreamService] Error saving "${title}": ${error.message}`);
      stats.errors++;
    }
  }
};

// ── Main entry point ─────────────────────────────────────────────────────────

/**
 * syncDonghuaStream
 * ─────────────────
 * Scrapes donghuastream.org's full episode catalog into the DB.
 *
 * @param {object} [options]
 * @param {number} [options.maxSitemaps=SITEMAP_LIMIT]  Ceiling on sitemap files
 * @param {number} [options.maxEpisodes=Infinity]       Ceiling on episodes to process
 * @param {number} [options.delay=REQUEST_DELAY_MS]     Delay between page fetches
 * @returns {Promise<{ episodes: number, added: number, matched: number, skipped: number, errors: number, unparseable: number }>}
 */
const syncDonghuaStream = async ({ maxSitemaps = SITEMAP_LIMIT, maxEpisodes = Infinity, delay = REQUEST_DELAY_MS } = {}) => {
  const stats = { episodes: 0, added: 0, matched: 0, skipped: 0, errors: 0, unparseable: 0 };

  const baseUrl = (process.env.DONGHUASTREAM_BASE || DEFAULT_BASE).replace(/\/+$/, '');
  if (process.env.DONGHUASTREAM_ENABLED !== 'true') {
    console.log('[DonghuaStreamService] DONGHUASTREAM_ENABLED != "true" — skipping. (Set it to "true" in .env to enable.)');
    return stats;
  }

  if (_importRunning) {
    console.log('[DonghuaStreamService] Import already in progress — skipping this trigger.');
    return stats;
  }
  _importRunning = true;

  try {
    await runImport(baseUrl, { maxSitemaps, maxEpisodes, delay }, stats);
  } finally {
    _importRunning = false;
  }

  return stats;
};

/**
 * runImport
 * ──────────
 * The actual import body (extracted so the concurrency guard is always
 * released via try/finally, even if collection throws).
 *
 * @param {string} baseUrl
 * @param {{ maxSitemaps: number, maxEpisodes: number, delay: number }} options
 * @param {object} stats   Mutable stats counter
 */
const runImport = async (baseUrl, { maxSitemaps, maxEpisodes, delay }, stats) => {

  console.log('\n' + '─'.repeat(60));
  console.log(`[DonghuaStreamService] Sync started at ${new Date().toLocaleString()}`);
  console.log(`[DonghuaStreamService] Source: ${baseUrl}`);
  console.log('─'.repeat(60));

  const urls = await collectEpisodeUrls(baseUrl, { maxSitemaps, maxEpisodes });
  stats.episodes = urls.length;
  console.log(`[DonghuaStreamService] Processing ${urls.length} episode page(s)...`);

  for (let i = 0; i < urls.length; i++) {
    const pageUrl = urls[i];

    try {
      const page = await parseEpisodePage(pageUrl);

      if (!page || !page.title) {
        console.warn(`[DonghuaStreamService] No title found: ${pageUrl}`);
        stats.errors++;
        await sleep(delay);
        continue;
      }

      const parsed = await normaliseTitle(page.title);

      if (!parsed || !parsed.animeName || !parsed.episodeNumber) {
        console.warn(`[DonghuaStreamService] Unparseable title: "${page.title}"`);
        stats.unparseable++;
        await sleep(delay);
        continue;
      }

      const source = classifyEmbed(page.embedUrl);
      if (!source) {
        console.warn(`[DonghuaStreamService] No usable embed on: ${page.title}`);
        stats.skipped++;
        await sleep(delay);
        continue;
      }

      const anime = await findOrCreateAnime(parsed.animeName, parsed.slug);
      await upsertEpisode({
        anime,
        parsed,
        source,
        thumbnail: page.thumbnail,
        title    : page.title,
        pageUrl,
        stats,
      });

    } catch (error) {
      console.error(`[DonghuaStreamService] Error processing ${pageUrl}: ${error.message}`);
      stats.errors++;
    }

    await sleep(delay);
  }

  console.log(
    `\n[DonghuaStreamService] Done | Episodes: ${stats.episodes}` +
    ` | Added: ${stats.added} | Matched: ${stats.matched}` +
    ` | Skipped: ${stats.skipped} | Unparseable: ${stats.unparseable} | Errors: ${stats.errors}`
  );
  console.log('─'.repeat(60) + '\n');
};

module.exports = { syncDonghuaStream, collectEpisodeUrls, parseEpisodePage, classifyEmbed };
