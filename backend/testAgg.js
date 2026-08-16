const mongoose = require('mongoose');
const Anime = require('./models/Anime');
require('dotenv').config();

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  const animeList = await Anime.aggregate([
    {
      $lookup: {
        from: 'episodes',
        localField: '_id',
        foreignField: 'animeId',
        as: '_eps'
      }
    },
    { $match: { '_eps.0': { $exists: true } } },
    {
      $addFields: {
        episodeCount: { $max: '$_eps.episodeNumber' }
      }
    },
    { $project: { _eps: 0 } },
    { $limit: 1 }
  ]);
  console.log('Sample output:', animeList[0].title, animeList[0].episodeCount);
  process.exit(0);
}
run();
