require('dotenv').config();
const mongoose = require('mongoose');

mongoose.connect(process.env.MONGODB_URI).then(async () => {
  const Anime = require('../models/Anime');
  const { enrichAnimeMetadata } = require('../services/animeMetadataService');

  // Reset metadataFetched so we can test
  await Anime.updateMany({}, { metadataFetched: false });

  const animeList = await Anime.find({});
  console.log('Testing metadata fetch for', animeList.length, 'anime(s)...\n');

  for (const anime of animeList) {
    await enrichAnimeMetadata(anime);
  }

  // Show results
  const updated = await Anime.find({}).lean();
  console.log('\n=== RESULTS ===');
  updated.forEach(a => {
    console.log('\n' + a.title);
    console.log('  Source     :', a.metadataSource || 'none');
    console.log('  Description:', (a.description || 'NONE').substring(0, 100) + '...');
    console.log('  Genres     :', (a.genres || []).join(', ') || 'NONE');
    console.log('  Rating     :', a.rating || 'NONE');
    console.log('  Year       :', a.releaseYear || 'NONE');
    console.log('  Status     :', a.status);
    console.log('  Poster     :', a.poster ? 'YES (' + a.poster.substring(0, 50) + ')' : 'NONE');
  });

  await mongoose.disconnect();
  process.exit(0);
}).catch(e => { console.error('Error:', e.message); process.exit(1); });
