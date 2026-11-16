// @ts-nocheck
const mongoose = require('mongoose');
const Anime = require('./models/Anime');
const Episode = require('./models/Episode');
require('dotenv').config();

mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/donghua').then(async () => {
  const anime = await Anime.findOne({ title: /Battle Through the Heavens/i });
  if (anime) {
    console.log("Anime:", anime.title);
    const eps = await Episode.find({ animeId: anime._id }).sort({ episodeNumber: -1 }).limit(3);
    console.log("Episodes:");
    eps.forEach(ep => {
      console.log(`- Ep ${ep.episodeNumber}:`);
      console.log(JSON.stringify(ep.sources, null, 2));
    });
  } else {
    console.log("Anime not found");
  }
  process.exit(0);
}).catch(console.error);
