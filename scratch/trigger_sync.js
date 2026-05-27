const path = require('path');
const { syncVideos } = require('./backend/services/dailymotionService');
const mongoose = require('mongoose');
require('dotenv').config({ path: path.join(__dirname, 'backend', '.env') });

async function runSync() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Starting sync...');
    const stats = await syncVideos();
    console.log('Sync completed:', stats);
    await mongoose.disconnect();
  } catch (err) {
    console.error('Sync failed:', err);
  }
}

runSync();
