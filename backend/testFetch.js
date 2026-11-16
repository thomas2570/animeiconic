// @ts-nocheck
const axios = require('axios');
axios.get('https://donghuafun.com/index.php/vod/play/id/14/sid/1/nid/1.html', {
  headers: { 'User-Agent': 'Mozilla/5.0' }
}).then(res => {
  const m = res.data.match(/var player_aaaa=\{(.*?)\}<\/script>/s);
  const config = JSON.parse('{' + m[1] + '}');
  console.log("FROM:", config.from);
}).catch(console.error);
