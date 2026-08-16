const mongoose = require('mongoose');
const Episode = require('../models/Episode');
const Anime = require('../models/Anime');
require('dotenv').config();

(async () => {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/donghua');
  const total = await Episode.countDocuments();
  const pat = await Episode.countDocuments({ thumbnail: /www\.dailymotion\.com\/thumbnail\/video\// });
  const s2 = await Episode.countDocuments({ thumbnail: /s[12]\.dmcdn\.net/ });
  const missing = await Episode.countDocuments({ $or: [{ thumbnail: { $exists: false } }, { thumbnail: '' }, { thumbnail: null }] });

  const dups = await Episode.aggregate([
    { $group: { _id: '$thumbnail', n: { $sum: 1 } } },
    { $match: { n: { $gt: 1 } } },
    { $sort: { n: -1 } },
    { $limit: 10 },
  ]);
  console.log('total eps:', total);
  console.log('www.dailymotion pattern:', pat);
  console.log('s2.dmcdn.net real CDN:', s2);
  console.log('missing/empty:', missing);
  console.log('--- top duplicate thumbnails ---');
  dups.forEach((d) => console.log(d.n, 'x', d._id && d._id.slice(0, 100)));

  const noPoster = await Anime.countDocuments({ $or: [{ poster: { $exists: false } }, { poster: '' }, { poster: null }] });
  const dupPosters = await Anime.aggregate([
    { $group: { _id: '$poster', n: { $sum: 1 } } },
    { $match: { n: { $gt: 1 } } },
    { $sort: { n: -1 } },
    { $limit: 8 },
  ]);
  console.log('anime no poster:', noPoster, '/', await Anime.countDocuments());
  console.log('--- top duplicate posters ---');
  dupPosters.forEach((d) => console.log(d.n, 'x', d._id && d._id.slice(0, 100)));
  process.exit(0);
})();
