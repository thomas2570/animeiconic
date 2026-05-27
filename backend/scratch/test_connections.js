const mongoose = require('mongoose');
const { getAccessToken, fetchPlaylists } = require('../services/dailymotionService');
require('dotenv').config();

async function runDiagnostics() {
  console.log('==================================================');
  console.log('🔍 SYSTEM DIAGNOSTICS: MONGODB & DAILYMOTION');
  console.log('==================================================');

  // 1. Test MongoDB
  console.log('\n--- 1. Testing MongoDB Connection ---');
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('❌ MONGODB_URI is not set in backend/.env!');
  } else {
    try {
      console.log('Connecting to MongoDB...');
      await mongoose.connect(uri);
      console.log('✅ MongoDB Connected successfully!');
      
      const collections = await mongoose.connection.db.listCollections().toArray();
      console.log('Available collections:', collections.map(c => c.name).join(', ') || '(none)');
      
      // Try to read Anime and Episode collections
      try {
        const Anime = mongoose.model('Anime', new mongoose.Schema({}, { strict: false }), 'animes');
        const Episode = mongoose.model('Episode', new mongoose.Schema({}, { strict: false }), 'episodes');
        const animeCount = await Anime.countDocuments();
        const epCount = await Episode.countDocuments();
        console.log(`📊 DB Stats: Anime count = ${animeCount}, Episode count = ${epCount}`);
      } catch (dbErr) {
        console.warn('⚠️ Could not query collections (schemas might not be registered):', dbErr.message);
      }

      await mongoose.disconnect();
      console.log('MongoDB connection closed.');
    } catch (err) {
      console.error('❌ MongoDB Connection failed:', err.message);
    }
  }

  // 2. Test Dailymotion API
  console.log('\n--- 2. Testing Dailymotion API Integration ---');
  const clientId = process.env.DM_CLIENT_ID;
  const clientSecret = process.env.DM_CLIENT_SECRET;
  const channel = process.env.DM_CHANNEL || '3d_donghua';
  
  console.log(`DM_CLIENT_ID: ${clientId ? 'Configured ✅' : 'NOT Configured ❌'}`);
  console.log(`DM_CLIENT_SECRET: ${clientSecret ? 'Configured ✅' : 'NOT Configured ❌'}`);
  console.log(`DM_CHANNEL: "${channel}"`);

  if (!clientId || !clientSecret) {
    console.error('❌ Dailymotion client ID/secret missing!');
  } else {
    try {
      console.log('Requesting OAuth 2.0 Access Token from Dailymotion...');
      const token = await getAccessToken();
      console.log('✅ Dailymotion OAuth token acquired successfully!');
      
      console.log('Fetching playlists from Dailymotion channel...');
      const playlists = await fetchPlaylists();
      console.log(`✅ Successfully fetched playlists! Count: ${playlists.length}`);
      if (playlists.length > 0) {
        console.log('Playlists found:');
        playlists.forEach((p, idx) => {
          console.log(`  ${idx + 1}. [${p.id}] ${p.name}`);
        });
      } else {
        console.log('No playlists found on this channel.');
      }
    } catch (err) {
      console.error('❌ Dailymotion API Integration failed:', err.message);
    }
  }
  console.log('\n==================================================');
}

runDiagnostics();
