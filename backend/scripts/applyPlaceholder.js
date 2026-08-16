/**
 * applyPlaceholder.js — gives zero-poster anime the neutral placeholder image
 * so the frontend never renders an empty <img src="">.
 *
 * Run:  node scripts/applyPlaceholder.js
 */

const mongoose = require('mongoose');
require('dotenv').config();

const Anime   = require('../models/Anime');
const Episode = require('../models/Episode');

const PLACEHOLDER = '/placeholder-poster.svg';

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  const all = await Anime.find({ poster: { $in: ['', null] } }, 'title').lean();
  let updated = 0;

  for (const a of all) {
    const epCount = await Episode.countDocuments({ animeId: a._id });
    if (epCount > 0) continue;
    await Anime.findByIdAndUpdate(a._id, { poster: PLACEHOLDER });
    updated++;
    console.log('  🖼 ', (a.title || '').slice(0, 45));
  }

  console.log(`\nSet ${updated} anime to the neutral placeholder poster.`);
  await mongoose.disconnect();
  process.exit(0);
})().catch((e) => { console.error('FATAL:', e.message); process.exit(1); });
