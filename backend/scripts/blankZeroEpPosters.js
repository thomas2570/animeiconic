/**
 * blankZeroEpPosters.js — no-cartoon guarantee for catalog movie entries.
 *
 * The donghuafun catalog includes movie/trailer entries (e.g. "Soul Land
 * Movie : 9528") that have no imported episodes. A previous import stored
 * dead 2025-era donghuafun uploads or foreign cartoons (Kitsu/MyAnimeList)
 * as their posters. Deleting them doesn't stick — the import re-creates them
 * on every cycle — so instead we blank their posters: the frontend falls back
 * to the neutral "DONGHUA" placeholder, and the importer's poster guard keeps
 * future imports from writing dead/cartoon posters again.
 *
 * Run:  node scripts/blankZeroEpPosters.js
 */

const mongoose = require('mongoose');
require('dotenv').config();

const Anime   = require('../models/Anime');
const Episode = require('../models/Episode');

const BAD_POSTER = /media\.kitsu\.app|myanimelist\.net|upload\.wikimedia\.org/;

const isDeadUpload = (url) => {
  if (!url || !/\/upload\/vod\/\d{8}-\d+\//.test(url)) return false;
  const date = (url.match(/\/upload\/vod\/(\d{8})-/) || [])[1];
  return !!date && parseInt(date, 10) < 20260316;
};

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  const all = await Anime.find({}, 'title poster banner').lean();
  let blanked = 0;

  for (const a of all) {
    const poster = a.poster || '';
    if (!BAD_POSTER.test(poster) && !isDeadUpload(poster)) continue;
    const epCount = await Episode.countDocuments({ animeId: a._id });
    if (epCount > 0) continue; // anime with episodes are handled elsewhere

    await Anime.findByIdAndUpdate(a._id, { poster: '', banner: '' });
    blanked++;
    console.log('  🚫 blanked:', (a.title || '').slice(0, 45));
  }

  console.log(`\nBlanked ${blanked} zero-episode posters (neutral placeholder, no cartoons).`);
  await mongoose.disconnect();
  process.exit(0);
})().catch((e) => { console.error('FATAL:', e.message); process.exit(1); });
