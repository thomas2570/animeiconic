/**
 * fixPosters.js — poster repair (idempotent, safe to re-run)
 * ─────────────────────────────────────────────────────────────────────────────
 * Ensures EVERY anime has a poster that (a) is a real donghua image and
 * (b) actually loads in the browser.
 *
 * Problems fixed:
 *   1. Cartoon posters from foreign anime DBs (media.kitsu.app /
 *      cdn.myanimelist.net / upload.wikimedia.org) — leftovers from an old
 *      metadata enrichment. Those images often belong to a DIFFERENT show
 *      (e.g. "Shattering the Galaxy" showed the poster for "Tatakae!!
 *      Iczer-1").
 *   2. Dead poster URLs. donghuafun.com rebuilt its upload CDN in March 2026;
 *      every pre-2026 `/upload/vod/20xx...` URL now 404s. The importer and
 *      earlier episode backfills stored many of those dead URLs.
 *
 * Strategy per anime:
 *   - If the current poster URL loads (HTTP 200 + image/*) → keep it.
 *   - Otherwise find the first VERIFIED working image from the anime's own
 *     episodes, in quality order:
 *       1. donghuafun img.php proxy (real poster, hotlinked from douban)
 *       2. donghuafun post-2026 upload (real poster)
 *       3. Dailymotion CDN frame (x240 — real frame from the actual episode)
 *   - If no episode image works → re-scrape the donghuafun detail page and
 *     verify its this-pic-bj / og:image.
 *
 * Run:  node scripts/fixPosters.js
 * ─────────────────────────────────────────────────────────────────────────────
 */

const mongoose = require('mongoose');
const axios = require('axios');
const cheerio = require('cheerio');
require('dotenv').config();

const Anime   = require('../models/Anime');
const Episode = require('../models/Episode');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const BAD_POSTER_CDNS = /upload\.wikimedia\.org/;
const GENERIC_UPLOAD  = /\/upload\/vod\/20260316-1\/1e67d540eeb160e1578cfb4d99a76d0b\.webp/;

/**
 * isDeadUpload
 * ─────────────
 * True when the URL is a donghuafun /upload/vod/... file dated BEFORE the
 * March 2026 site rebuild. Every pre-2026 upload 404s now (the rebuild lost
 * the old files), so those URLs must never be used as a poster.
 */
const isDeadUpload = (url) => {
  if (!url || !/donghuafun\.com\/upload\/vod\/\d{8}-\d+\//.test(url)) return false;
  const date = (url.match(/\/upload\/vod\/(\d{8})-/) || [])[1];
  return !!date && parseInt(date, 10) < 20260316;
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ── URL verification (cached) ────────────────────────────────────────────────

const _verifyCache = new Map();

/**
 * Does this URL actually load an image in a browser?
 * GETs with a browser UA, follows redirects, closes the stream immediately.
 */
const verify = async (url) => {
  if (!url || !/^https?:\/\//i.test(url)) return false;
  if (_verifyCache.has(url)) return _verifyCache.get(url);

  let ok = false;
  try {
    const res = await axios.get(url, {
      headers        : { 'User-Agent': UA, Referer: 'https://donghuafun.com/' },
      timeout        : 15000,
      maxRedirects   : 5,
      validateStatus : (s) => s === 200,
      responseType   : 'stream',
    });
    ok = /^image\//i.test(res.headers['content-type'] || '');
    res.data.destroy(); // we only need the headers
  } catch (_) {
    ok = false;
  }
  _verifyCache.set(url, ok);
  return ok;
};

/** True when the URL is a "real poster" candidate (not just a video frame) */
const isPosterLike = (url) =>
  /img\.php\?url=/i.test(url) || /\/upload\/vod\/2026/i.test(url);

/** True when the URL is worth trying (a real image, not a dead-era upload) */
const isCandidate = (url) =>
  !!url && /^https?:\/\//i.test(url) && !isDeadUpload(url) && !GENERIC_UPLOAD.test(url);

/**
 * Pick the best VERIFIED image for an anime from its own episodes.
 * @returns {Promise<string|null>} verified URL, or null
 */
const bestEpisodeImage = async (animeId) => {
  const eps = await Episode.find({ animeId }, 'thumbnail sources')
    .sort({ episodeNumber: 1 })
    .lean();

  // Candidate pool: { url, posterLike } — poster-like sources tried first
  const candidates = [];
  const seen = new Set();
  const push = (url, posterLike) => {
    if (isCandidate(url) && !seen.has(url)) {
      seen.add(url);
      candidates.push({ url, posterLike: !!posterLike });
    }
  };

  for (const ep of eps) {
    const t = ep.thumbnail || '';
    if (isCandidate(t)) push(t, isPosterLike(t));
    // DM thumbnail redirect — resolves to the CDN frame for the real video
    for (const s of ep.sources || []) {
      if (s.type === 'dailymotion' && s.videoId && /^[a-z0-9]+$/i.test(s.videoId)) {
        push(`https://www.dailymotion.com/thumbnail/video/${s.videoId}`, false);
      }
    }
  }

  // Poster-like candidates first (real posters beat low-res frames)
  candidates.sort((a, b) => (b.posterLike ? 1 : 0) - (a.posterLike ? 1 : 0));

  for (const c of candidates) {
    if (await verify(c.url)) return c.url;
    await sleep(150);
  }
  return null;
};

/**
 * Best-effort donghuafun poster lookup (search + detail page), verified.
 * @returns {Promise<string|null>}
 */
const fetchDonghuaFunPoster = async (title) => {
  const base = (process.env.DONGHUAFUN_BASE || 'https://donghuafun.com').replace(/\/+$/, '');
  const get = async (url) => {
    const { data } = await axios.get(url, { headers: { 'User-Agent': UA }, timeout: 25000 });
    return data;
  };

  const trySearch = async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await get(`${base}/index.php/vod/search.html?wd=${encodeURIComponent(title)}`);
      } catch (error) {
        if (attempt < 2) await sleep(12000);
        else throw error;
      }
    }
  };

  try {
    const searchHtml = await trySearch();
    const $ = cheerio.load(searchHtml);

    let detailHref = null;
    $('a[href]').each((i, el) => {
      const href = $(el).attr('href') || '';
      if (!detailHref && /\/index\.php\/vod\/detail\/id\/\d+\.html/.test(href)) detailHref = href;
    });
    if (!detailHref) return null;

    await sleep(5000);

    let detailHtml;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        detailHtml = await get(`${base}${detailHref}`);
        break;
      } catch (error) {
        if (attempt < 2) await sleep(12000);
        else throw error;
      }
    }

    const $$ = cheerio.load(detailHtml);
    const candidates = [];

    const bg = $$('.this-pic-bj').first().attr('style') || '';
    const m = bg.match(/url\(['"]?([^'")]+)['"]?\)/);
    if (m && m[1]) candidates.push(m[1]);

    const og = $$('meta[property="og:image"]').attr('content') || '';
    if (og && !/^data:/i.test(og)) candidates.push(og);

    for (const raw of candidates) {
      let url = raw;
      if (/^\//.test(url)) url = base + url;
      if (BAD_POSTER_CDNS.test(url)) continue;
      if (await verify(url)) return url;
      await sleep(400);
    }
    return null;
  } catch (error) {
    console.log(`  ⚠️  donghuafun lookup failed for "${title}": ${error.message}`);
    return null;
  }
};

async function main() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected. Auditing all anime posters...\n');

  const all = await Anime.find({}, 'title poster banner').lean();
  console.log(`Auditing ${all.length} anime.\n`);

  let kept = 0, repaired = 0, dead = 0, untouchedBad = 0;

  for (let i = 0; i < all.length; i++) {
    const anime = all[i];
    const title = (anime.title || '(untitled)').slice(0, 45);
    const poster = anime.poster || '';

    const badSource = BAD_POSTER_CDNS.test(poster);
    const deadEra   = isDeadUpload(poster);
    const loads     = badSource || deadEra ? false : await verify(poster);

    if (!badSource && !deadEra && loads) {
      kept++;
      continue;
    }

    console.log(`  🔧 "${title}" — ${badSource ? 'wrong-source' : deadEra ? 'dead-era URL' : 'does not load'} (${(i + 1)}/${all.length})`);

    let newPoster = await bestEpisodeImage(anime._id);

    if (!newPoster) {
      console.log(`     no working episode image — asking donghuafun...`);
      newPoster = await fetchDonghuaFunPoster(anime.title);
      await sleep(6000);
    }

    if (!newPoster || !(await verify(newPoster))) {
      dead++;
      console.log(`  ⛔ SKIP "${title}" — no verified donghua image available.`);
      continue;
    }

    const updates = { poster: newPoster };
    if (!anime.banner || BAD_POSTER_CDNS.test(anime.banner) || isDeadUpload(anime.banner) || !(await verify(anime.banner))) {
      updates.banner = newPoster;
    }

    await Anime.findByIdAndUpdate(anime._id, updates);
    repaired++;
    console.log(`  ✅ "${title}" → ${newPoster.slice(0, 100)}`);
    await sleep(300);
  }

  console.log(`\nDone. Kept: ${kept} | Repaired: ${repaired} | Still unrepairable: ${dead}`);
  await mongoose.disconnect();
  process.exit(0);
}

main().catch((e) => { console.error('FATAL:', e.message); process.exit(1); });
