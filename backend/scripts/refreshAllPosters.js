/**
 * refreshAllPosters.js
 * ───────────────────
 * Refreshes every anime's poster by re-fetching its donghuafun detail page
 * with the FIXED extractor (this-pic-bj background-image first, og:image
 * fallback — NO img[data-src] which grabs wrong posters from Related Videos).
 */
const mongoose = require('mongoose');
const Anime = require('../models/Anime');
const axios = require('axios');
const cheerio = require('cheerio');
require('dotenv').config({ quiet: true });

const BASE = process.env.DONGHUAFUN_BASE || 'https://donghuafun.com';
const TYPE_ID = parseInt(process.env.DONGHUAFUN_TYPE_ID || '20', 10);
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const GENERIC_UPLOAD = /\/upload\/vod\/20260316-1\/1e67d540eeb160e1578cfb4d99a76d0b\.webp/;

async function fetchWithRetry(url, attempts = 4) {
  for (let i = 0; i < attempts; i++) {
    try {
      const { data } = await axios.get(url, { headers: { 'User-Agent': UA }, timeout: 25000 });
      if (data && data.length > 30000) return data;
    } catch (e) {
      if (e.response && e.response.status === 404) return null;
    }
    await sleep(1500 * (i + 1));
  }
  return null;
}

const decodeHtml = (str) =>
  (str || '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(parseInt(n, 10)))
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .trim();

// id → title map from catalog pages
async function getCatalog() {
  const map = new Map();
  for (let page = 1; page <= 20; page++) {
    const url = page === 1
      ? `${BASE}/index.php/vod/type/id/${TYPE_ID}.html`
      : `${BASE}/index.php/vod/type/id/${TYPE_ID}/page/${page}.html`;
    const html = await fetchWithRetry(url);
    if (!html) break;
    const $ = cheerio.load(html);
    let found = 0;
    $('a[href]').each((i, el) => {
      const href = $(el).attr('href') || '';
      const m = href.match(/vod\/detail\/id\/(\d+)\.html/);
      if (m && !map.has(m[1])) {
        const title = decodeHtml($(el).attr('title') || '');
        if (title) { map.set(m[1], title); found++; }
      }
    });
    console.log(`catalog page ${page}: +${found} (total ${map.size})`);
    if (found === 0) break;
    await sleep(400);
  }
  return map;
}

function extractPoster(html) {
  const $ = cheerio.load(html);
  let poster = '';

  // Source 1: this-pic-bj background-image (the real poster)
  const picBj = $('.this-pic-bj').first();
  if (picBj.length) {
    const style = picBj.attr('style') || '';
    const bg = style.match(/url\(['"]?([^'")]+)['"]?\)/);
    if (bg && bg[1] && !GENERIC_UPLOAD.test(bg[1])) {
      poster = /^https?:\/\//i.test(bg[1]) ? bg[1] : `${BASE}${bg[1]}`;
    }
  }

  // Source 2: og:image meta tag (always correct)
  if (!poster) {
    const og = $('meta[property="og:image"]').attr('content') || '';
    if (og && !GENERIC_UPLOAD.test(og) && !/^data:/i.test(og)) {
      poster = /^https?:\/\//i.test(og) ? og : `${BASE}${og}`;
    }
  }

  return poster;
}

(async () => {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/donghua');

  const catalog = await getCatalog();
  console.log('catalog size:', catalog.size);

  // title (normalized) → id
  const titleToId = new Map();
  catalog.forEach((title, id) => {
    const key = title.toLowerCase().replace(/\s+/g, ' ');
    if (!titleToId.has(key)) titleToId.set(key, id);
  });

  const animes = await Anime.find({}).select('title poster').lean();
  console.log('anime in DB:', animes.length);

  let updated = 0, failed = 0, skipped = 0;
  for (const anime of animes) {
    const key = anime.title.toLowerCase().replace(/\s+/g, ' ');
    let id = titleToId.get(key);
    if (!id) {
      const entry = [...catalog.entries()].find(
        ([, t]) => t.toLowerCase().replace(/\s+/g, ' ').startsWith(anime.title.toLowerCase().slice(0, 25))
      );
      if (!entry) { console.log('  NO ID in catalog:', anime.title); failed++; continue; }
      id = entry[0];
    }
    const html = await fetchWithRetry(`${BASE}/index.php/vod/detail/id/${id}.html`);
    if (!html) { console.log('  FAILED fetch:', anime.title); failed++; continue; }
    const poster = extractPoster(html);
    if (poster && poster !== anime.poster) {
      await Anime.updateOne({ _id: anime._id }, { poster });
      console.log(`  ✅ ${anime.title.slice(0, 45)} → ${poster.slice(0, 80)}`);
      updated++;
    } else {
      skipped++;
    }
    await sleep(300);
  }

  console.log(`\ndone. updated: ${updated}, skipped: ${skipped}, failed: ${failed}`);
  process.exit(0);
})();
