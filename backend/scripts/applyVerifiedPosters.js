/**
 * applyVerifiedPosters.js — apply manually-verified AniList posters.
 *
 * These two AniList entries were verified to be the correct shows by their
 * native names:
 *   "The Legend of Wuhun Continent" → 武魂大陆 (Wu Hun Dalu)
 *   "Deep Dive : Forced Rewind"     → 深潜：强制倒带 (Shen Qian)
 *
 * Run:  node scripts/applyVerifiedPosters.js
 */

const mongoose = require('mongoose');
const axios = require('axios');
require('dotenv').config();

const Anime = require('../models/Anime');

const MAP = {
  'The Legend of Wuhun Continent': 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx199417-nSwxEVkdb5fz.jpg',
  'Deep Dive : Forced Rewind': 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx137711-8vvco18VBOXc.jpg',
};

const verify = async (url) => {
  try {
    const res = await axios.get(url, {
      headers        : { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36' },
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

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  for (const [title, url] of Object.entries(MAP)) {
    const anime = await Anime.findOne({ title });
    if (!anime) { console.log('not found:', title); continue; }
    if (!(await verify(url))) { console.log('cover does not load:', title); continue; }
    await Anime.findByIdAndUpdate(anime._id, { poster: url, banner: url });
    console.log('✅', title, '→', url.slice(0, 80));
  }
  await mongoose.disconnect();
  process.exit(0);
})().catch((e) => { console.error('FATAL:', e.message); process.exit(1); });
