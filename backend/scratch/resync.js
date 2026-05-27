require('dotenv').config();
const mongoose = require('mongoose');

mongoose.connect(process.env.MONGODB_URI).then(async () => {
  const Episode = require('../models/Episode');
  const Anime = require('../models/Anime');

  // Step 1: Delete ALL episodes (they had wrong animeId from old deleted anime)
  const epDel = await Episode.deleteMany({});
  console.log('Cleared episodes:', epDel.deletedCount);

  // Step 2: Run fresh sync
  console.log('Running fresh sync...');
  const { syncVideos } = require('../services/dailymotionService');
  await syncVideos();

  // Step 3: Verify
  const anime = await Anime.findOne({}).lean();
  const eps = await Episode.find({ animeId: anime._id }).sort({ episodeNumber: 1 }).lean();

  console.log('\n=== FINAL STATE ===');
  console.log('Anime:', anime.title, '| _id:', anime._id.toString());
  console.log('Episodes:', eps.length);
  eps.forEach(e => {
    console.log('  EP' + e.episodeNumber + ' | ' + e.title + ' | animeId matches: ' + (e.animeId.toString() === anime._id.toString()));
  });

  await mongoose.disconnect();
  process.exit(0);
}).catch(e => { console.error(e.message); process.exit(1); });
