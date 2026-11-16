const mongoose = require('mongoose');
const Episode = require('./models/Episode');
require('dotenv').config();

mongoose.connect(process.env.MONGO_URI || process.env.MONGODB_URI).then(async () => {
  const total = await Episode.countDocuments();
  const withSources = await Episode.countDocuments({ 'sources.0': { $exists: true } });
  
  const sample = await Episode.find({}).sort({ createdAt: 1 }).limit(5);
  const sampleLast = await Episode.find({}).sort({ createdAt: -1 }).limit(3);
  
  console.log('=== DB Stats ===');
  console.log('Total episodes:', total);
  console.log('With sources:', withSources);
  console.log('\n--- Oldest 5 eps ---');
  sample.forEach(e => {
    console.log('EP', e.episodeNumber, JSON.stringify(
      (e.sources || []).map(s => ({ label: s.label, type: s.type, url: (s.videoId||'').slice(0, 60) }))
    ));
  });
  console.log('\n--- Newest 3 eps ---');
  sampleLast.forEach(e => {
    console.log('EP', e.episodeNumber, JSON.stringify(
      (e.sources || []).map(s => ({ label: s.label, type: s.type, url: (s.videoId||'').slice(0, 60) }))
    ));
  });
  process.exit(0);
}).catch(console.error);
