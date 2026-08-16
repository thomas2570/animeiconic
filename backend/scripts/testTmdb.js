const axios = require('axios');
const cheerio = require('cheerio');
const mongoose = require('mongoose');
const Anime = require('../models/Anime');
require('dotenv').config({ path: '.env' });

async function searchTmdb(query) {
  try {
    const { data } = await axios.get(`https://www.themoviedb.org/search?query=${encodeURIComponent(query)}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept-Language': 'en-US,en;q=0.9'
      }
    });
    const $ = cheerio.load(data);
    const firstResult = $('.poster img').first();
    let imgPath = firstResult.attr('src') || firstResult.attr('data-src');
    if (imgPath) {
      if (imgPath.startsWith('/')) imgPath = 'https://www.themoviedb.org' + imgPath;
      // Convert thumbnail url to high res url
      // Example: https://media.themoviedb.org/t/p/w94_and_h141_bestv2/qA1rC7D2Xl2fWzL1f2uQ2N4F4v3.jpg
      // To: https://media.themoviedb.org/t/p/w600_and_h900_bestv2/qA1rC7D2Xl2fWzL1f2uQ2N4F4v3.jpg
      imgPath = imgPath.replace(/w94_and_h141/, 'w600_and_h900');
      return imgPath;
    }
  } catch(e) {}
  return null;
}

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  const titles = [
    "Hua Jianghu Tiangang",
    "The Legend of Wuhun Continent",
    "Curious Tales of a Temple",
    "Deep Dive : Forced Rewind",
    "Renegade Immortal Battle of Gods",
    "Battle Through the Heavens : The Journey Again",
    "The Bad Guys",
    "Soul Land Movie : 9528",
    "Soul Land : Movie Legend of the Divine Realm",
    "Renegade Immortal Movie 3",
    "One Hundred Thousand Years of Qi Training Movie",
    "Sword of Coming Movie : Thirteen Battles"
  ];
  
  for (let title of titles) {
    let img = await searchTmdb(title);
    if (!img) img = await searchTmdb(title.replace(/ Movie.*/, ''));
    if (!img) img = await searchTmdb(title.split(':')[0].trim());
    
    console.log(title, '=>', img);
    
    if (img) {
      const dbTitle = title.replace(' Again', ' Agai'); // to match DB if truncated
      let anime = await Anime.findOne({ title: { $regex: dbTitle.split(':')[0].trim(), $options: 'i' } });
      if (anime) {
        anime.poster = img;
        await anime.save();
        console.log('Saved for', anime.title);
      }
    }
  }
  process.exit(0);
}
run();
