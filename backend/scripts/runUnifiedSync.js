require('dotenv').config();
const dns = require('dns');
try { dns.setServers(['8.8.8.8', '1.1.1.1']); } catch(e) {}
const mongoose = require('mongoose');
const { syncDonghuaFun } = require('../services/donghuafunService');
const { syncDonghuaWorld } = require('../services/donghuaworldService');
const { syncVideos } = require('../services/dailymotionService');

const MONGO_URI = process.env.MONGODB_URI || process.env.MONGO_URI;

if (!MONGO_URI) {
  console.error('❌ MONGODB_URI is not set!');
  process.exit(1);
}

console.log('────────────────────────────────────────────────────────────');
console.log('🚀 Donghua Automated Sync Starting at:', new Date().toISOString());
console.log('────────────────────────────────────────────────────────────');

mongoose
  .connect(MONGO_URI)
  .then(async () => {
    console.log('✅ MongoDB Connected successfully.');

    const isFullSync = process.env.FULL_SYNC === 'true';
    const maxPages = isFullSync ? 20 : parseInt(process.env.SYNC_MAX_PAGES || '5', 10);
    const maxAnime = isFullSync ? Infinity : parseInt(process.env.SYNC_MAX_ANIME || '120', 10);

    console.log(`ℹ️ Mode: ${isFullSync ? 'FULL CATALOG SYNC' : 'INCREMENTAL QUICK SYNC'} (Pages: ${maxPages}, Max Anime: ${maxAnime})`);

    // 1. Dailymotion Sync (if channel provided)
    if (process.env.DM_CHANNEL) {
      try {
        console.log('\n[1/3] 📺 Syncing Dailymotion...');
        await syncVideos();
        console.log('✅ Dailymotion Sync complete.');
      } catch (err) {
        console.error('⚠️ Dailymotion Sync warning:', err.message);
      }
    }

    // 2. DonghuaFun Sync
    if (process.env.DONGHUAFUN_ENABLED !== 'false') {
      try {
        console.log('\n[2/3] 🎬 Syncing DonghuaFun Catalog...');
        await syncDonghuaFun({ maxAnime, maxPages });
        console.log('✅ DonghuaFun Sync complete.');
      } catch (err) {
        console.error('⚠️ DonghuaFun Sync warning:', err.message);
      }
    }

    // 3. DonghuaWorld Sync
    if (process.env.DONGHUAWORLD_ENABLED !== 'false') {
      try {
        console.log('\n[3/3] 🌐 Syncing DonghuaWorld Catalog...');
        await syncDonghuaWorld({ maxAnime, maxPages });
        console.log('✅ DonghuaWorld Sync complete.');
      } catch (err) {
        console.error('⚠️ DonghuaWorld Sync warning:', err.message);
      }
    }

    console.log('\n════════════════════════════════════════════════════════════');
    console.log('🎉 All Automated Sync Tasks Finished Successfully!');
    console.log('════════════════════════════════════════════════════════════');
    process.exit(0);
  })
  .catch((err) => {
    console.error('❌ MongoDB Connection Error:', err.message);
    process.exit(1);
  });
