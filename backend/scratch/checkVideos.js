require('dotenv').config();
const mongoose = require('mongoose');

mongoose.connect(process.env.MONGODB_URI).then(async () => {
  const { fetchPlaylists, fetchPlaylistVideos, fetchChannelVideos } = require('../services/dailymotionService');

  console.log('\n=== FETCHING PLAYLISTS ===');
  const playlists = await fetchPlaylists();
  console.log('Playlists found:', playlists.length);

  for (const pl of playlists) {
    console.log('\nPlaylist:', pl.name, '| ID:', pl.id);
    const videos = await fetchPlaylistVideos(pl.id);
    console.log('Videos:', videos.length);
    videos.forEach((v, i) => {
      console.log('  [' + i + '] id:' + v.id + ' | title: ' + v.title);
    });
  }

  console.log('\n=== ALL CHANNEL VIDEOS ===');
  const allVids = await fetchChannelVideos();
  allVids.forEach((v, i) => {
    console.log('[' + i + '] id:' + v.id + ' | title: ' + v.title);
  });

  await mongoose.disconnect();
  process.exit(0);
}).catch(e => { console.error('Error:', e.message); process.exit(1); });
