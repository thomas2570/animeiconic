// @ts-nocheck
const axios = require('axios');
axios.get('https://donghuafun.com/index.php/vod/search.html?wd=Battle', {
  headers: { 'User-Agent': 'Mozilla/5.0' }
}).then(res => {
  const match = res.data.match(/\/index\.php\/vod\/detail\/id\/(\d+)\.html/g);
  console.log([...new Set(match)]);
}).catch(console.error);
