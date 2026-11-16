const mongoose = require('mongoose');
const Anime = require('./models/Anime');
const Episode = require('./models/Episode');
require('dotenv').config();

mongoose.connect(process.env.MONGO_URI || process.env.MONGODB_URI).then(async () => {
  const totalAnime = await Anime.countDocuments();
  const withDfId = await Anime.countDocuments({ donghuafunId: { $ne: null } });
  const totalEps = await Episode.countDocuments();
  
  // Count old broken DM episodes
  const allEps = await Episode.find({}, { sources: 1 }).lean();
  let broken = 0, working = 0, multiServer = 0;
  for (const ep of allEps) {
    const srcs = ep.sources || [];
    if (srcs.length > 1) { multiServer++; working++; }
    else if (srcs.length === 1) {
      if (srcs[0].type === 'dailymotion' && srcs[0].videoId.startsWith('x')) broken++;
      else working++;
    }
  }

  console.log('=== STATUS REPORT ===');
  console.log(`Anime in DB:           ${totalAnime}`);
  console.log(`Anime with DF ID:      ${withDfId} / ${totalAnime}`);
  console.log('');
  console.log(`Total episodes:        ${totalEps}`);
  console.log(`Multi-server episodes: ${multiServer}  ✅`);
  console.log(`Working episodes:      ${working}  ✅`);
  console.log(`Broken (dead DM):      ${broken}  ❌`);
  console.log(`% Working:             ${Math.round(working/totalEps*100)}%`);
  process.exit(0);
}).catch(console.error);
