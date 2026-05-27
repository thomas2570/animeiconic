const mongoose = require('mongoose');
const Episode = require('./models/Episode');
const Anime = require('./models/Anime');
require('dotenv').config();

async function checkEpisodes() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    
    const episodes = await Episode.find({}).populate('animeId');
    console.log(`Total episodes found: ${episodes.length}`);
    
    episodes.forEach(ep => {
      console.log(`- EP${ep.episodeNumber}: ${ep.title} | Anime: ${ep.animeId?.title || 'ORPHANED'}`);
    });

    await mongoose.disconnect();
  } catch (err) {
    console.error(err);
  }
}

checkEpisodes();
