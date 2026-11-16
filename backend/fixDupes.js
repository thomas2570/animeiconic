const mongoose = require('mongoose');
const Episode = require('./models/Episode');
require('dotenv').config();

mongoose.connect(process.env.MONGO_URI || process.env.MONGODB_URI).then(async () => {
  console.log('Fixing duplicate sources in DB...');
  
  const episodes = await Episode.find({ 'sources.1': { $exists: true } });
  let fixed = 0;
  
  for (const ep of episodes) {
    const seen = new Map();
    const deduped = [];
    
    for (const src of ep.sources) {
      const key = src.label;
      if (!seen.has(key)) {
        seen.set(key, true);
        deduped.push(src);
      }
    }
    
    if (deduped.length < ep.sources.length) {
      ep.sources = deduped;
      await ep.save();
      fixed++;
    }
  }
  
  console.log(`Fixed ${fixed} episodes with duplicate sources.`);
  process.exit(0);
}).catch(console.error);
