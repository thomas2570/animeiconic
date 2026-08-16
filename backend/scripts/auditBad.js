const mongoose = require('mongoose');
require('dotenv').config();
const Anime = require('../models/Anime');
const Episode = require('../models/Episode');

const isDeadUpload = (url) => {
  if (!url || !/\/upload\/vod\/\d{8}-\d+\//.test(url)) return false;
  const date = (url.match(/\/upload\/vod\/(\d{8})-/) || [])[1];
  return !!date && parseInt(date, 10) < 20260316;
};

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  const all = await Anime.find({}, 'title poster').lean();
  const bad = [];
  for (const a of all) {
    const p = a.poster || '';
    if (/media\.kitsu|myanimelist|wikipedia/.test(p) || isDeadUpload(p) || !p) bad.push(a);
  }
  console.log('FINAL BAD COUNT:', bad.length);
  for (const b of bad) {
    const p = b.poster || '';
    const eps = await Episode.find({ animeId: b._id }, 'sources thumbnail').lean();
    const dmValid = eps.some((e) => (e.sources || []).some((s) => s.type === 'dailymotion' && /^[a-z0-9]{6,}$/i.test(s.videoId)));
    const other = eps.some((e) => (e.sources || []).some((s) => s.type !== 'dailymotion' && s.videoId));
    console.log(' ', (b.title || '').slice(0, 45), '| eps:', eps.length, '| dmValid:', dmValid, '| otherSrc:', other, '|', p.slice(0, 55));
  }
  await mongoose.disconnect();
  process.exit(0);
})().catch((e) => { console.error(e.message); process.exit(1); });
