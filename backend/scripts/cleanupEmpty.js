/**
 * cleanupEmpty.js — final cleanup
 * ─────────────────────────────────────────────────────────────────────────────
 * 1. Deletes zero-episode anime whose posters are still bad (Kitsu/MyAnimeList
 *    cartoons or dead donghuafun uploads). These are stale leftovers from the
 *    old lucidonghua import — nothing to watch, not in the donghuafun catalog.
 *    Their comments are removed too so nothing dangles.
 * 2. Blanks episode thumbnails that point to dead pre-2026 donghuafun uploads,
 *    replacing them with the anime's (working) poster so watch pages fall back
 *    to a real image.
 *
 * Run:  node scripts/cleanupEmpty.js
 * ─────────────────────────────────────────────────────────────────────────────
 */

const mongoose = require('mongoose');
require('dotenv').config();

const Anime   = require('../models/Anime');
const Episode = require('../models/Episode');
const Comment = require('../models/Comment');

const BAD_POSTER_CDNS = /media\.kitsu\.app|myanimelist\.net|upload\.wikimedia\.org/;

const isDeadUpload = (url) => {
  if (!url || !/\/upload\/vod\/\d{8}-\d+\//.test(url)) return false;
  const date = (url.match(/\/upload\/vod\/(\d{8})-/) || [])[1];
  return !!date && parseInt(date, 10) < 20260316;
};

const verify = async (url) => {
  if (!url || !/^https?:\/\//i.test(url)) return false;
  try {
    const axios = require('axios');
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

  // ── 1. Delete zero-episode anime with bad posters ─────────────────────────
  const all = await Anime.find({}, 'title poster').lean();
  let deleted = 0, commentsRemoved = 0;

  for (const a of all) {
    const poster = a.poster || '';
    const badPoster = BAD_POSTER_CDNS.test(poster) || isDeadUpload(poster) || !poster;
    if (!badPoster) continue;

    const epCount = await Episode.countDocuments({ animeId: a._id });
    if (epCount > 0) {
      console.log(`  ↪ keep (has ${epCount} episodes): ${(a.title || '').slice(0, 45)}`);
      continue;
    }

    const del = await Comment.deleteMany({ animeId: a._id });
    commentsRemoved += del.deletedCount || 0;
    await Anime.findByIdAndDelete(a._id);
    deleted++;
    console.log(`  🗑  deleted: ${(a.title || '').slice(0, 45)}`);
  }
  console.log(`\nDeleted ${deleted} zero-episode anime (${commentsRemoved} comments removed).\n`);

  // ── 2. Blank dead episode thumbnails → fall back to anime poster ──────────
  const eps = await Episode.find({ thumbnail: /\/upload\/vod\/\d{8}-\d+\// }).lean();
  let fixed = 0, kept = 0;
  for (const ep of eps) {
    if (!isDeadUpload(ep.thumbnail)) continue;
    const anime = await Anime.findById(ep.animeId, 'poster').lean();
    const replacement = anime && anime.poster && (await verify(anime.poster)) ? anime.poster : '';
    await Episode.updateOne({ _id: ep._id }, { thumbnail: replacement });
    fixed++;
    if (replacement) kept++;
  }
  console.log(`Episode thumbnails cleaned: ${fixed} (${kept} now fall back to a working anime poster).`);

  await mongoose.disconnect();
  process.exit(0);
})().catch((e) => { console.error('FATAL:', e.message); process.exit(1); });
