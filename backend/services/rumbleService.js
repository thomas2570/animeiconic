/**
 * rumbleService.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Syncs a Rumble channel as a second video source for episodes (the same
 * pattern luciferdonghua uses: Dailymotion + Rumble server tabs).
 *
 * Rumble has no public API and hides its video grid behind JavaScript, so the
 * scraper relies on what IS server-rendered: links of the form
 *   /v<id>-<url-slug>.html
 * The slug is a URL-safe copy of the video title, so it is decoded back into
 * a readable title when no title element is available.
 *
 * Sources scraped:
 *   - channel home page        https://rumble.com/c/<channel>
 *   - videos listing           https://rumble.com/c/<channel>/videos
 *   - paginated pages          ?page=N (until a page yields nothing new)
 *
 * Each video title is parsed (same parser/AI used for Dailymotion), matched
 * against existing anime+episode records, and attached to the episode's
 * `sources` array as an iframe embed:  https://rumble.com/embed/<id>/
 *
 * Environment:
 *   RUMBLE_CHANNEL   – channel slug (e.g. "hdonghua") or full channel URL.
 *                      Omit to disable (sync is skipped gracefully).
 * ─────────────────────────────────────────────────────────────────────────────
 */

const axios    = require('axios');
const cheerio  = require('cheerio');
const Anime    = require('../models/Anime');
const Episode  = require('../models/Episode');
const { normaliseTitle } = require('./aiTitleService');

const RUMBLE_BASE   = 'https://rumble.com';
const USER_AGENT    = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const MAX_PAGES     = 10;

// ── Helpers ──────────────────────────────────────────────────────────────────

/**
 * slugToTitle
 * ────────────
 * Converts a Rumble URL slug back into a readable title.
 *   "tales-of-herding-gods-episode-84-preview" -> "Tales Of Herding Gods Episode 84 Preview"
 *
 * @param {string} slug
 * @returns {string}
 */
const slugToTitle = (slug) =>
  slug
    .split('-')
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(' ');

/**
 * resolveChannelBase
 * ───────────────────
 * Normalises the configured channel into the base "videos" listing URL.
 *
 *   "hdonghua"                      -> https://rumble.com/c/hdonghua/videos
 *   "https://rumble.com/c/hdonghua"  -> https://rumble.com/c/hdonghua/videos
 *   "https://rumble.com/c/hdonghua/videos" -> unchanged
 *
 * @returns {string|null}
 */
const resolveChannelBase = () => {
  const raw = process.env.RUMBLE_CHANNEL;
  if (!raw) return null;

  let channel = String(raw).trim().replace(/\/+$/, '');

  if (!/^https?:\/\//i.test(channel)) {
    channel = `${RUMBLE_BASE}/c/${channel}/videos`;
  } else if (!channel.endsWith('/videos')) {
    channel = `${channel}/videos`;
  }

  return channel;
};

/**
 * parseVideoLinks
 * ────────────────
 * Extracts { id, title } pairs from a channel page's HTML.
 * Uses the h3.thumbnail__title element when present, otherwise decodes the
 * URL slug into a title.
 *
 * @param {string} html
 * @returns {Array<{ id: string, title: string }>}
 */
const parseVideoLinks = (html) => {
  const $ = cheerio.load(html);
  const out = [];

  $('a[href*="/v"]').each((i, el) => {
    const href = $(el).attr('href') || '';
    const match = href.match(/\/v([0-9a-z]+)-([a-z0-9-]+)\.html/i);
    if (!match) return;

    const id = match[1];
    const slug = match[2];

    // Prefer an explicit title element inside the link
    const h3 = $(el).find('h3.thumbnail__title');
    const explicit =
      (h3.attr('title') || '').trim() ||
      h3.text().trim() ||
      $(el).attr('title')?.trim() ||
      $(el).text().trim();

    out.push({ id, title: explicit || slugToTitle(slug) });
  });

  return out;
};

/**
 * fetchChannelVideos
 * ───────────────────
 * Scrapes visible videos from the configured Rumble channel (home page +
 * videos listing + pagination), deduping by video ID.
 *
 * @param {object} [options]
 * @param {number} [options.maxPages=MAX_PAGES]  Pagination ceiling
 * @returns {Promise<Array<{ id: string, title: string, url: string }>>}
 */
const fetchChannelVideos = async ({ maxPages = MAX_PAGES } = {}) => {
  const baseUrl = resolveChannelBase();
  if (!baseUrl) {
    console.warn('[RumbleService] RUMBLE_CHANNEL not set — skipping Rumble sync.');
    return [];
  }

  // Also scrape the channel home page — it renders title links server-side
  const channelUrl = baseUrl.replace(/\/videos$/, '');
  const urlsToFetch = [channelUrl, baseUrl];

  console.log(`[RumbleService] Scraping channel: ${channelUrl}`);

  const videos = [];
  const seen   = new Set();

  for (const url of urlsToFetch) {
    try {
      const { data } = await axios.get(url, {
        headers: { 'User-Agent': USER_AGENT },
        timeout: 15000,
      });
      for (const v of parseVideoLinks(data)) {
        if (seen.has(v.id)) continue;
        seen.add(v.id);
        videos.push({ id: v.id, title: v.title, url: `${RUMBLE_BASE}/v${v.id}` });
      }
      await sleep(400);
    } catch (error) {
      console.warn(`[RumbleService] Failed fetching ${url}: ${error.message}`);
    }
  }

  // Pagination: keep paging while new videos are found
  for (let page = 2; page <= maxPages; page++) {
    const url = `${baseUrl}?page=${page}`;
    try {
      const { data } = await axios.get(url, {
        headers: { 'User-Agent': USER_AGENT },
        timeout: 15000,
      });
      const found = parseVideoLinks(data).filter((v) => !seen.has(v.id));
      if (found.length === 0) break;

      for (const v of found) {
        seen.add(v.id);
        videos.push({ id: v.id, title: v.title, url: `${RUMBLE_BASE}/v${v.id}` });
      }
      await sleep(500);
    } catch (error) {
      console.warn(`[RumbleService] Failed fetching ${url}: ${error.message}`);
      break;
    }
  }

  console.log(`[RumbleService] Collected ${videos.length} video(s) from channel.`);
  return videos;
};

// ── Sync logic ───────────────────────────────────────────────────────────────

/**
 * syncRumbleSources
 * ─────────────────
 * Main entry point. Scrapes the Rumble channel, parses each video title,
 * finds the matching episode in the DB, and attaches the Rumble source.
 *
 * @returns {Promise<{ videos: number, matched: number, unmatched: number, errors: number }>}
 */
const syncRumbleSources = async () => {
  const stats = { videos: 0, matched: 0, unmatched: 0, errors: 0 };

  const videos = await fetchChannelVideos();
  if (videos.length === 0) return stats;

  stats.videos = videos.length;
  console.log('\n' + '─'.repeat(60));
  console.log('[RumbleService] Matching Rumble videos to episodes...');
  console.log('─'.repeat(60));

  for (const video of videos) {
    try {
      const parsed = await normaliseTitle(video.title);

      if (!parsed || !parsed.animeName || !parsed.episodeNumber) {
        console.warn(`[RumbleService] Unparseable title: "${video.title}"`);
        stats.unmatched++;
        continue;
      }

      const anime = await Anime.findOne({
        title: { $regex: new RegExp('^' + escapeRegex(parsed.animeName) + '$', 'i') },
      });

      if (!anime) {
        console.warn(`[RumbleService] No anime match for "${video.title}" -> "${parsed.animeName}"`);
        stats.unmatched++;
        continue;
      }

      const episode = await Episode.findOne({
        animeId: anime._id,
        episodeNumber: parsed.episodeNumber,
      });

      if (!episode) {
        console.warn(
          `[RumbleService] No episode ${parsed.episodeNumber} for "${anime.title}" (${video.title})`
        );
        stats.unmatched++;
        continue;
      }

      const rumbleSource = {
        label  : 'Rumble',
        type   : 'iframe',
        videoId: `${RUMBLE_BASE}/embed/${video.id}/`,
      };

      const exists = (episode.sources || []).some(
        (s) => s.videoId === rumbleSource.videoId
      );

      if (!exists) {
        episode.sources = [...(episode.sources || []), rumbleSource];
        await episode.save();
        console.log(
          `[RumbleService] ✅ Attached Rumble to "${anime.title}" EP${episode.episodeNumber} (${video.id})`
        );
      } else {
        console.log(`[RumbleService] Already attached: "${anime.title}" EP${episode.episodeNumber}`);
      }

      stats.matched++;
    } catch (error) {
      console.error(`[RumbleService] Error for "${video.title}": ${error.message}`);
      stats.errors++;
    }
  }

  console.log(
    `[RumbleService] Done | Videos: ${stats.videos} | Matched: ${stats.matched}` +
    ` | Unmatched: ${stats.unmatched} | Errors: ${stats.errors}`
  );
  console.log('─'.repeat(60) + '\n');

  return stats;
};

// ── Utilities ────────────────────────────────────────────────────────────────

/** Pause execution for `ms` milliseconds */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Escape special regex characters */
const escapeRegex = (str) =>
  str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = { syncRumbleSources, fetchChannelVideos, resolveChannelBase };
