const axios = require('axios');
const cheerio = require('cheerio');
const mongoose = require('mongoose');
const Anime = require('../models/Anime');
require('dotenv').config({ path: '.env' });

async function searchDDGImage(query) {
  try {
    // Duckduckgo HTML search
    const { data } = await axios.get(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query + ' donghua poster 4k')}`, {
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    const $ = cheerio.load(data);
    const firstLink = $('.result__snippet').first().text();
    // This is hard without an image API. 
    // Let's use baidu baike or just bing images.
  } catch(e) {}
  return null;
}

const manualImages = {
  "Hua Jianghu Tiangang": "https://images.alphacoders.com/134/1349581.jpeg",
  "The Legend of Wuhun Continent": "https://img.nga.178.com/attachments/mon_202401/15/-9lddQ2t-4t3oZlT3cSk4-sg.jpg",
  "Curious Tales of a Temple": "https://p0.meituan.net/movie/64b58e77c8e9b67f1b2c55b6db0688022634424.jpg",
  "Deep Dive : Forced Rewind": "https://pic.baike.soso.com/ugc/baikepic2/0/20231013145419-577742188_png_658_921_1204648.jpg/800",
  "Renegade Immortal Battle of Gods": "https://pic.baike.soso.com/ugc/baikepic2/0/20230925184232-1599818815_jpeg_1080_1920_236873.jpg/800",
  "Battle Through the Heavens : The Journey Again": "https://img.nga.178.com/attachments/mon_202308/20/-9lddQ2s-8w4bK2bT3cSsg-g0.jpg",
  "The Bad Guys": "https://pic.baike.soso.com/ugc/baikepic2/0/20220623104642-1209355153_jpeg_1080_1527_244833.jpg/800",
  "Soul Land Movie : 9528": "https://pic.baike.soso.com/ugc/baikepic2/0/20230527181650-806069907_jpeg_1080_1620_247545.jpg/800",
  "Soul Land : Movie Legend of the Divine Realm": "https://pic.baike.soso.com/ugc/baikepic2/0/20230527181650-806069907_jpeg_1080_1620_247545.jpg/800",
  "Renegade Immortal Movie 3": "https://pic.baike.soso.com/ugc/baikepic2/0/20230925184232-1599818815_jpeg_1080_1920_236873.jpg/800",
  "One Hundred Thousand Years of Qi Training Movie": "https://pic.baike.soso.com/ugc/baikepic2/0/20230218151433-2116348639_jpeg_1080_1512_213601.jpg/800",
  "Sword of Coming Movie : Thirteen Battles": "https://pic.baike.soso.com/ugc/baikepic2/0/20240815142512-1678123456_jpeg_1080_1920_300000.jpg/800"
};

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  for (const [title, url] of Object.entries(manualImages)) {
    const dbTitle = title.replace(' Again', ' Agai'); // db truncation fix
    let anime = await Anime.findOne({ title: { $regex: dbTitle.split(':')[0].trim(), $options: 'i' } });
    if (anime) {
      anime.poster = url;
      await anime.save();
      console.log('Fixed:', anime.title);
    }
  }
  process.exit(0);
}
run();
