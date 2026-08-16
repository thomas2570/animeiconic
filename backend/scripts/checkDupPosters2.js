const mongoose = require('mongoose');
const Anime = require('../models/Anime');
require('dotenv').config({ quiet: true });

(async () => {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/donghua');
  const dups = await Anime.aggregate([
    { $group: { _id: '$poster', n: { $sum: 1 }, ids: { $addToSet: '$_id' } } },
    { $match: { n: { $gt: 1 } } },
    { $sort: { n: -1 } },
    { $limit: 5 },
  ]);
  for (const d of dups) {
    console.log('---');
    console.log(d.n, 'anime share:', (d._id || '').slice(0, 110));
    const animes = await Anime.find({ _id: { $in: d.ids } }).select('title').lean();
    animes.slice(0, 6).forEach((a) => console.log('   ', a.title));
  }
  process.exit(0);
})();
