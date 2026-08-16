const axios = require('axios');
const cheerio = require('cheerio');
const mongoose = require('mongoose');
const Anime = require('../models/Anime');
require('dotenv').config({ path: '.env' });

async function searchDuckDuckGoImage(query) {
  try {
    const html = await axios.get(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query + ' donghua poster 4k')}`, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
    });
    const $ = cheerio.load(html.data);
    
    // DuckDuckGo HTML doesn't have an image search tab directly, but we can search yandex or bing via API?
    // Let's try searching MyAnimeList or TMDB directly via their search pages instead.
  } catch (e) {
    console.error(e.message);
  }
}

// Let's try grabbing from a donghua site directly: animexin.vip
async function searchAnimexin(query) {
  try {
    const { data } = await axios.get(`https://animexin.vip/?s=${encodeURIComponent(query)}`, {
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    const $ = cheerio.load(data);
    const img = $('.thumbnail img').first().attr('src');
    return img;
  } catch(e) { return null; }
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
    let img = await searchAnimexin(title);
    if (!img) img = await searchAnimexin(title.replace(/ Movie.*/, ''));
    if (!img) img = await searchAnimexin(title.split(':')[0].trim());
    console.log(title, '=>', img);
  }
  process.exit(0);
}
run();
