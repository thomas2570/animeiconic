const mongoose = require('mongoose');
require('dotenv').config();
const Anime = require('../models/Anime');
const Episode = require('../models/Episode');

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  const recreated = await Anime.find(
    { title: { $in: [
      'Renegade Immortal Battle of Gods',
      'Battle Through the Heavens : The Journey Against Fate',
      'The Bad Guys',
      'Soul Land Movie : 9528',
      'Soul Land : Movie Legend of the Divine Realm',
      'Renegade Immortal Movie 3',
      'One Hundred Thousand Years of Qi Training Movie',
      'Sword of Coming Movie : Thirteen Battles',
      'Swallowed Star Movie: Battle at Primordial St',
      'Master of Mirror',
      'Fierce Sabre in the Snow',
    ] } },
    'title poster createdAt'
  ).lean();

  console.log('RECREATED COUNT:', recreated.length);
  for (const a of recreated) {
    const c = await Episode.countDocuments({ animeId: a._id });
    const ep = await Episode.findOne({ animeId: a._id }, 'sources').lean();
    const srcs = (ep?.sources || []).map((s) => `${s.type}:${s.videoId}`).join(' | ');
    console.log(' ', a.title.slice(0, 45), '| created:', a.createdAt.toISOString().slice(5, 16), '| eps:', c, '|', (a.poster || '(empty)').slice(0, 55));
    if (srcs) console.log('      srcs:', srcs.slice(0, 100));
  }

  console.log('\nTOTAL ANIME:', await Anime.countDocuments());
  await mongoose.disconnect();
  process.exit(0);
})().catch((e) => { console.error(e.message); process.exit(1); });
