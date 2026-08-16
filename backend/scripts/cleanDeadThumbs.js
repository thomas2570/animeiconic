/**
 * cleanDeadThumbs.js — replaces dead pre-2026 donghuafun episode thumbnails
 * with the anime's working poster (or '' so the frontend falls back).
 *
 * Run:  node scripts/cleanDeadThumbs.js
 */

const mongoose = require('mongoose');
const axios = require('axios');
require('dotenv').config();

const Anime   = require('../models/Anime');
const Episode = require('../models/Episode');

const isDeadUpload = (url) => {
  if (!url || !/\/upload\/vod\/\d{8}-\d+\//.test(url)) return false;
  const date = (url.match(/\/upload\/vod\/(\d{8})-/) || [])[1];
  return !!date && parseInt(date, 10) < 20260316;
};

const verify = async (url) => {
  try {
    const res = await axios.get(url, {
      headers        : { 'User-Agent': 'Mozilla/5.0' },
      timeout        : 12000,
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
  const eps = await Episode.find({}).select('thumbnail animeId').lean();
  let fixed = 0;
  for (const ep of eps) {
    if (!isDeadUpload(ep.thumbnail || '')) continue;
    const anime = await Anime.findById(ep.animeId, 'poster').lean();
    let replacement = '';
    if (anime?.poster && (await verify(anime.poster))) replacement = anime.poster;
    await Episode.updateOne({ _id: ep._id }, { thumbnail: replacement });
    fixed++;
  }
  console.log('Fixed dead thumbnails:', fixed);
  await mongoose.disconnect();
  process.exit(0);
})().catch((e) => { console.error('FATAL:', e.message); process.exit(1); });
