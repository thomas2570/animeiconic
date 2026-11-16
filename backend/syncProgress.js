const mongoose = require('mongoose');
const Episode = require('./models/Episode');
require('dotenv').config();

mongoose.connect(process.env.MONGO_URI || process.env.MONGODB_URI).then(async () => {
  const total = await Episode.countDocuments();
  const multiSource = await Episode.countDocuments({ 'sources.1': { $exists: true } });
  const singleSource = total - multiSource;

  // Count old-style x*** Dailymotion IDs (almost certainly dead)
  const allEps = await Episode.find({}, { sources: 1 }).lean();
  let oldDM = 0, newDM = 0, noSource = 0;
  for (const ep of allEps) {
    const dm = (ep.sources || []).find(s => s.type === 'dailymotion');
    if (!dm) { noSource++; continue; }
    if ((dm.videoId || '').startsWith('x')) oldDM++;
    else newDM++;
  }

  console.log('=== Sync Progress Report ===');
  console.log(`Total episodes:          ${total}`);
  console.log(`Multi-server episodes:   ${multiSource}  (working - have backup sources)`);
  console.log(`Single-server episodes:  ${singleSource} (Dailymotion-only)`);
  console.log(`Old DM IDs (dead x***):  ${oldDM}  (likely broken)`);
  console.log(`New DM IDs (valid):      ${newDM}`);
  console.log(`No Dailymotion at all:   ${noSource}`);
  console.log('');
  console.log(`Progress: ${Math.round((total - oldDM) / total * 100)}% episodes likely working`);
  process.exit(0);
}).catch(console.error);
