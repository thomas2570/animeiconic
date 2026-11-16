const axios = require('axios');

async function checkEpisode(animeId, sid, nid) {
  const url = `https://donghuafun.com/index.php/vod/play/id/${animeId}/sid/${sid}/nid/${nid}.html`;
  try {
    const res = await axios.get(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
      timeout: 8000
    });
    const m = res.data.match(/var player_[a-z0-9_]+\s*=\s*(\{[^<]+\})/i);
    if (m) {
      try {
        const cfg = JSON.parse(m[1]);
        console.log(`  sid=${sid}: from="${cfg.from}" url="${(cfg.url||'').slice(0,70)}"`);
      } catch { console.log(`  sid=${sid}: parse error`); }
    } else {
      console.log(`  sid=${sid}: no player config found`);
    }
  } catch (e) {
    console.log(`  sid=${sid}: error ${e.response?.status || e.message}`);
  }
  await new Promise(r => setTimeout(r, 400));
}

async function run() {
  console.log('\n=== Swallowed Star (id=20) all 7 servers EP1 ===');
  for (let sid = 1; sid <= 7; sid++) {
    await checkEpisode(20, sid, 1);
  }
  
  // Check an anime that has old x*** DM ID to see if it has other servers
  console.log('\n=== Battle Through the Heavens (id=14) all servers EP1 ===');
  for (let sid = 1; sid <= 7; sid++) {
    await checkEpisode(14, sid, 1);
  }
  
  // Check the very first EP of another anime (id=1)
  console.log('\n=== Anime id=1 all servers EP1 ===');
  for (let sid = 1; sid <= 5; sid++) {
    await checkEpisode(1, sid, 1);
  }
}

run().catch(console.error);
