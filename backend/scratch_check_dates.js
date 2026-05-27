const mongoose = require('mongoose');
const Episode = require('./models/Episode');
require('dotenv').config();

async function checkDates() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    
    const episodes = await Episode.find({}).sort({ createdAt: -1 });
    console.log(`Episodes sorted by latest created:`);
    
    episodes.forEach(ep => {
      console.log(`- ${ep.title} | Created: ${ep.createdAt}`);
    });

    await mongoose.disconnect();
  } catch (err) {
    console.error(err);
  }
}

checkDates();
