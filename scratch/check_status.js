const mongoose = require('mongoose');
const Anime = require('./backend/models/Anime');
require('dotenv').config({ path: './backend/.env' });

async function checkStatus() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const anime = await Anime.find({}, 'title status');
    console.log('Anime Statuses:');
    anime.forEach(a => {
      console.log(`- ${a.title}: ${a.status}`);
    });
    await mongoose.disconnect();
  } catch (err) {
    console.error(err);
  }
}

checkStatus();
