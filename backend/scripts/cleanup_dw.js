require('dotenv').config();
const mongoose = require('mongoose');
const Anime = require('../models/Anime');
const Episode = require('../models/Episode');

const MONGO_URI = process.env.MONGODB_URI || process.env.MONGO_URI;

mongoose.connect(MONGO_URI).then(async () => {
  console.log('✅ MongoDB Connected');
  try {
    // Find anime that have a donghuaworldId but NO donghuafunId.
    // These are the exclusive cartoons added incorrectly by DonghuaWorld.
    const dwOnly = await Anime.find({
      donghuaworldId: { $exists: true, $ne: null, $ne: '' },
      donghuafunId: { $in: [null, undefined, ''] },
    }).select('_id title').lean();

    const ids = dwOnly.map((a) => a._id);
    const epCount = await Episode.countDocuments({ animeId: { $in: ids } });

    console.log(`🧹 Found ${dwOnly.length} DonghuaWorld-only cartoons/shows (${epCount} episodes).`);
    
    if (ids.length > 0) {
      dwOnly.forEach((a) => console.log(`  🗑 Deleting: ${a.title}`));
      const epDel = await Episode.deleteMany({ animeId: { $in: ids } });
      const anDel = await Anime.deleteMany({ _id: { $in: ids } });
      console.log(`✅ Cleaned up ${anDel.deletedCount} anime and ${epDel.deletedCount} episodes.`);
    } else {
      console.log('✅ No junk cartoons found in database.');
    }
  } catch (err) {
    console.error('❌ Error during cleanup:', err);
  } finally {
    process.exit(0);
  }
}).catch(err => {
  console.error('❌ MongoDB Connection Error:', err.message);
  process.exit(1);
});
