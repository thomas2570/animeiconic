/**
 * backfillPosters.js
 * ─────────────────
 * Fixes anime whose poster is donghuafun's generic placeholder
 * (shared by 100+ anime). Walks the catalog pages to map DB anime titles →
 * donghuafun vod ids, re-fetches each detail page with the FIXED poster
 * extractor (this-pic-bj background-image), and updates the DB.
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

// Only the exact shared placeholder file is generic — donghuafun also stores
// real per-anime posters under /upload/vod/.
const PLACEHOLDER = [
  'https://donghuafun.com/upload/vod/20260316-1/1e67d540eeb160e1578cfb4d99a76d0b.webp',
  'https://donghuafun.com/img.php?url=https://img3.doubanio.com/view/photo/l/public/p2933346003.webp',
];

const isPlaceholder = (p) => !p || PLACEHOLDER.includes(p);

async function fetchWithRetry(url, attempts = 3) {
  for (let i = 0; i < attempts; i++) {
    try {
      const { data } = await axios.get(url, { headers: { 'User-Agent': UA }, timeout: 25000 });
      if (data && data.length > 30000) return data;
    } catch (e) {
      if (e.response && e.response.status === 404) return null;
    }
    await sleep(1200 * (i + 1));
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

// 1. Walk catalog → { id: title }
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
    console.log(`catalog page ${page}: ${found} new (total ${map.size})`);
    if (found === 0) break;
    await sleep(400);
  }
  return map;
}

// 2. Extract the real poster from a detail page (fixed logic)
function extractPoster(html) {
  const $ = cheerio.load(html);
  let poster = '';
  const picBj = $('.this-pic-bj').first();
  if (picBj.length) {
    const style = picBj.attr('style') || '';
    const bg = style.match(/url\(['"]?([^'")]+)['"]?\)/);
    if (bg && bg[1]) {
      poster = /^https?:\/\//i.test(bg[1]) ? bg[1] : `${BASE}${bg[1]}`;
    }
  }
  const GENERIC_UPLOAD = /\/upload\/vod\/20260316-1\/1e67d540eeb160e1578cfb4d99a76d0b\.webp/;
  if (!poster || GENERIC_UPLOAD.test(poster)) {
    $('img[data-src]').each((i, el) => {
      if (poster) return;
      const src = $(el).attr('data-src') || '';
      if (/myanimelist|logo-|shoutu45\/assets\/images/.test(src)) return;
      if (GENERIC_UPLOAD.test(src)) return;
      if (/\/upload\/|img\.php|doubanio|qpic|vfiles|gtimg/.test(src)) {
        poster = /^https?:\/\//i.test(src) ? src : `${BASE}${src}`;
      }
    });
  }
  return poster;
}

(async () => {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/donghua');

  // Find all anime with placeholder posters
  const affected = await Anime.find({ $or: PLACEHOLDER.map((p) => ({ poster: p })) }).lean();
  console.log('anime with placeholder poster:', affected.length);
  if (!affected.length) process.exit(0);

  // Build id → title map from catalog
  const catalog = await getCatalog();
  console.log('catalog size:', catalog.size);

  // Reverse map: normalized title → id (first match wins)
  const titleToId = new Map();
  catalog.forEach((title, id) => {
    const key = title.toLowerCase().replace(/\s+/g, ' ');
    if (!titleToId.has(key)) titleToId.set(key, id);
  });

  let updated = 0, notFound = 0, failed = 0;
  for (const anime of affected) {
    const key = anime.title.toLowerCase().replace(/\s+/g, ' ');
    const id = titleToId.get(key);
    if (!id) {
      // try prefix match (titles like "XXX Season 2" vs catalog title)
      const exact = [...catalog.entries()].find(
        ([, t]) => t.toLowerCase().replace(/\s+/g, ' ').startsWith(anime.title.toLowerCase().slice(0, 30))
      );
      if (!exact) { console.log('  NOT FOUND in catalog:', anime.title); notFound++; continue; }
      id2 = exact[0];
      const html = await fetchWithRetry(`${BASE}/index.php/vod/detail/id/${id2}.html`);
      if (!html) { console.log('  FAILED fetch:', anime.title); failed++; continue; }
      const poster = extractPoster(html);
      if (poster && !isPlaceholder(poster)) {
        await Anime.updateOne({ _id: anime._id }, { poster });
        console.log(`  ✅ ${anime.title} → ${poster.slice(0, 90)}`);
        updated++;
      } else {
        console.log('  still placeholder:', anime.title);
      }
      await sleep(350);
      continue;
    }
    const html = await fetchWithRetry(`${BASE}/index.php/vod/detail/id/${id}.html`);
    if (!html) { console.log('  FAILED fetch:', anime.title); failed++; continue; }
    const poster = extractPoster(html);
    if (poster && !isPlaceholder(poster)) {
      await Anime.updateOne({ _id: anime._id }, { poster });
      console.log(`  ✅ ${anime.title} → ${poster.slice(0, 90)}`);
      updated++;
    } else {
      console.log('  still placeholder:', anime.title);
    }
    await sleep(350);
  }

  console.log(`\ndone. updated: ${updated}, notFound: ${notFound}, failed: ${failed}`);
  process.exit(0);
})();
