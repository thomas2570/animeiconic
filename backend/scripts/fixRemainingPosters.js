/**
 * fixRemainingPosters.js — one-off: give the 4 remaining placeholder anime a
 * real poster from AniList (their Dailymotion videos are deleted and
 * donghuafun's own pages serve dead 404 images for them).
 *
 * Each title is matched against AniList and the cover is VERIFIED to (a) be
 * the correct show (english/romaji/native title match) and (b) actually load.
 *
 * Run:  node scripts/fixRemainingPosters.js
 */

const mongoose = require('mongoose');
const axios = require('axios');
require('dotenv').config();

const Anime = require('../models/Anime');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36';
const ANILIST_QUERY = `
query ($s: String) {
  Media(search: $s, type: ANIME) {
    title { english romaji native }
    coverImage { extraLarge large }
  }
}`;

const verify = async (url) => {
  if (!url || !/^https?:\/\//i.test(url)) return false;
  try {
    const res = await axios.get(url, {
      headers        : { 'User-Agent': UA },
      timeout        : 15000,
      maxRedirects   : 5,
      validateStatus : (s) => s === 200,
      responseType   : 'stream',
    });
    const ok = /^image\//i.test(res.headers['content-type'] || '');
    res.data.destroy();
    return ok;
  } catch (_) {
    return false;
  }
};

/** Confirm the AniList result is plausibly the same show as our title. */
const titlesMatch = (dbTitle, anilist) => {
  const hay = [anilist?.title?.english, anilist?.title?.romaji, anilist?.title?.native]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff ]/g, '');
  const needle = dbTitle.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff ]/g, '');
  if (!needle) return false;
  return hay.includes(needle.slice(0, 10)) || needle.split(' ').filter(w => w.length > 3).some(w => hay.includes(w));
};

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  const targets = await Anime.find(
    { poster: /\/upload\/vod\/20(?:2[0-5])\d\d\d\d-/ },
    'title poster banner'
  ).lean();

  console.log(`Checking ${targets.length} anime...\n`);
  let fixed = 0;

  for (const anime of targets) {
    console.log(`🔍 "${anime.title}"`);
    let meta = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const { data } = await axios.post(
          'https://graphql.anilist.co',
          { query: ANILIST_QUERY, variables: { s: anime.title } },
          { headers: { 'Content-Type': 'application/json' }, timeout: 15000 }
        );
        meta = data?.data?.Media || null;
        break;
      } catch (e) {
        if (attempt < 2) await new Promise((r) => setTimeout(r, 3000));
      }
    }

    if (!meta) { console.log('  ⛔ no AniList result'); continue; }

    const match = titlesMatch(anime.title, meta);
    const cover = meta.coverImage?.extraLarge || meta.coverImage?.large || '';
    console.log(`   anilist: "${meta.title.english || meta.title.romaji}" | native: ${meta.title.native || ''} | match: ${match}`);

    if (!match || !cover) { console.log('  ⛔ title mismatch or no cover — skipping'); continue; }
    if (!(await verify(cover))) { console.log('  ⛔ cover does not load — skipping'); continue; }

    await Anime.findByIdAndUpdate(anime._id, { poster: cover, banner: cover });
    fixed++;
    console.log(`  ✅ poster → ${cover.slice(0, 95)}`);
    await new Promise((r) => setTimeout(r, 1500));
  }

  console.log(`\nDone. Fixed: ${fixed} / ${targets.length}`);
  await mongoose.disconnect();
  process.exit(0);
})().catch((e) => { console.error('FATAL:', e.message); process.exit(1); });
