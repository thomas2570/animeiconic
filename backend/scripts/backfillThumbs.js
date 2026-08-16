const mongoose = require('mongoose');
const Episode = require('../models/Episode');
require('dotenv').config({ quiet: true });

const CONCURRENCY = 10;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function resolveThumb(videoId) {
  const plain = `https://www.dailymotion.com/thumbnail/video/${videoId}`;
  try {
    const res = await fetch(plain, {
      method: 'GET',
      redirect: 'manual',
      headers: { 'User-Agent': UA, Referer: 'https://donghuafun.com/' },
    });
    const loc = res.headers.get('location') || '';
    if (/^https?:\/\/s[12]\.dmcdn\.net\//.test(loc)) return loc;
    return plain;
  } catch (e) {
    return plain;
  }
}

(async () => {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/donghua');

  const eps = await Episode.find({ thumbnail: /www\.dailymotion\.com\/thumbnail\/video\// })
    .select('_id sources thumbnail')
    .lean();

  console.log('episodes with redirect-pattern thumbnail:', eps.length);

  // Unique video ids (from sources) → resolved CDN URL
  const cache = new Map();
  let cursor = 0;
  const worker = async () => {
    while (cursor < eps.length) {
      const ep = eps[cursor++];
      const dm = (ep.sources || []).find((s) => s.type === 'dailymotion');
      const vid = dm ? dm.videoId : (ep.thumbnail.match(/video\/([^/]+)$/) || [])[1];
      if (!vid) continue;
      if (!cache.has(vid)) {
        const cdn = await resolveThumb(vid);
        cache.set(vid, cdn);
        if (cache.size % 100 === 0) console.log(`resolved ${cache.size} unique ids...`);
        await sleep(120);
      }
      const target = cache.get(vid);
      if (target && target !== ep.thumbnail) {
        await Episode.updateOne({ _id: ep._id }, { thumbnail: target });
      }
    }
  };

  const workers = Array.from({ length: CONCURRENCY }, worker);
  await Promise.all(workers);

  console.log('done. unique ids resolved:', cache.size);
  process.exit(0);
})();
