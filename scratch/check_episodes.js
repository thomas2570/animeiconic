const mongoose = require('mongoose');
const Episode = require('./backend/models/Episode');
const Anime = require('./backend/models/Anime');
require('dotenv').config({ path: './backend/.env' });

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
