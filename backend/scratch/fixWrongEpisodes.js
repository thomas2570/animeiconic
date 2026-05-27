require('dotenv').config();
const mongoose = require('mongoose');

mongoose.connect(process.env.MONGODB_URI).then(async () => {
  const Episode = require('../models/Episode');
  const Anime   = require('../models/Anime');

  // These video IDs do NOT belong under BTTH
  const wrongVideoIds = [
    'xa6bua4',   // "Soul land episode 1" — wrong anime
    'xa6c1eo',   // "Sword of coming" — wrong anime (no playlist created yet)
  ];

  for (const videoId of wrongVideoIds) {
    const ep = await Episode.findOne({ videoId });
    if (ep) {
      console.log('Deleting: EP' + ep.episodeNumber + ' "' + ep.title + '" (videoId: ' + videoId + ')');
      await Episode.deleteOne({ videoId });
    } else {
      console.log('Not found in DB: ' + videoId);
    }
  }

  // Show final state
  console.log('\n=== FINAL DB STATE ===');
  const animeList = await Anime.find({}).lean();
  for (const a of animeList) {
    const eps = await Episode.find({ animeId: a._id }).sort({ episodeNumber: 1 }).lean();
    console.log('\n' + a.title + ' (' + eps.length + ' episodes)');
    eps.forEach(e => console.log('  EP' + e.episodeNumber + ' — ' + e.title));
  }

  await mongoose.disconnect();
  process.exit(0);
}).catch(e => { console.error(e.message); process.exit(1); });
