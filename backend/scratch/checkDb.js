require('dotenv').config();
const mongoose = require('mongoose');

mongoose.connect(process.env.MONGODB_URI).then(async () => {
  const Episode = require('../models/Episode');
  const Anime = require('../models/Anime');

  const eps = await Episode.find({}).lean();
  const anime = await Anime.find({}).lean();

  console.log('Anime count:', anime.length);
  console.log('Episode count:', eps.length);

  eps.forEach(e => {
    console.log('EP' + e.episodeNumber + ' animeId:' + e.animeId + ' videoId:' + e.videoId + ' title:' + e.title);
  });

  anime.forEach(a => {
    console.log('Anime: ' + a.title + ' _id:' + a._id);
  });

  await mongoose.disconnect();
  process.exit(0);
}).catch(e => { console.error(e.message); process.exit(1); });
