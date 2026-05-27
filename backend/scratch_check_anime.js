const mongoose = require('mongoose');
const Anime = require('./models/Anime');
require('dotenv').config();

async function checkAnime() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const anime = await Anime.find({});
    console.log(`Anime in DB: ${anime.length}`);
    anime.forEach(a => {
      console.log(`- ${a.title} | Status: ${a.status} | Poster: ${a.poster ? 'YES' : 'NO'}`);
    });
    await mongoose.disconnect();
  } catch (err) {
    console.error(err);
  }
}

checkAnime();
