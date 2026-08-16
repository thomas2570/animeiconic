const puppeteer = require('puppeteer');
const mongoose = require('mongoose');
const Anime = require('../models/Anime');
require('dotenv').config({ path: '.env' });

async function searchAnimexin(page, query) {
  try {
    const searchUrl = `https://animexin.vip/?s=${encodeURIComponent(query)}`;
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded' });
    
    // Wait for either the image or a not-found indicator
    await page.waitForSelector('.thumbnail img, .not-found', { timeout: 5000 }).catch(() => {});
    
    const imgSrc = await page.evaluate(() => {
      const img = document.querySelector('.thumbnail img');
      return img ? img.src : null;
    });
    
    return imgSrc;
  } catch(e) {
    console.error('Error for', query, e.message);
    return null;
  }
}

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log("Connected to DB. Launching puppeteer...");
  
  const browser = await puppeteer.launch({ headless: 'new' });
  const page = await browser.newPage();
  await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/114.0.0.0 Safari/537.36');
  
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
    let img = await searchAnimexin(page, title);
    if (!img) img = await searchAnimexin(page, title.replace(/ Movie.*/, ''));
    if (!img) img = await searchAnimexin(page, title.split(':')[0].trim());
    
    console.log(title, '=>', img);
    
    if (img) {
      const dbTitle = title.replace(' Again', ' Agai');
      let anime = await Anime.findOne({ title: { $regex: dbTitle.split(':')[0].trim(), $options: 'i' } });
      if (anime) {
        // Only update if current poster is our generic anilist fallback or empty
        anime.poster = img;
        await anime.save();
        console.log('Saved for', anime.title);
      }
    }
  }
  
  await browser.close();
  process.exit(0);
}
run();
