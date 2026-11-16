// @ts-nocheck
const axios = require('axios');
const cheerio = require('cheerio');

axios.get('https://donghuafun.com/index.php/vod/detail/id/14.html', {
  headers: { 'User-Agent': 'Mozilla/5.0' }
}).then(res => {
  const $ = cheerio.load(res.data);
  const links = [];
  $('a[href]').each((i, el) => {
    const href = $(el).attr('href');
    if (href && href.includes('/vod/play/id/14/')) {
      links.push(href);
    }
  });
  console.log("Total play links:", links.length);
  if (links.length > 0) {
    const latest = links[links.length - 1]; // or just a random one from the end
    console.log("Latest link:", latest);
    
    // Fetch this latest link
    axios.get(`https://donghuafun.com${latest}`, { headers: { 'User-Agent': 'Mozilla/5.0' }})
      .then(r => {
        const html = r.data;
        const m1 = html.match(/var player_[a-z0-9_]+=\{(.*?)\}<\/script>/s);
        const m2 = html.match(/var player_aaaa=(\{.*?\})/s);
        console.log("Regex 1 matched:", !!m1);
        console.log("Regex 2 matched:", !!m2);
      });
  }
}).catch(console.error);
