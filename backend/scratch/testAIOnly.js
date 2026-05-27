require('dotenv').config();
const { normaliseTitle } = require('../services/aiTitleService');

// These titles are intentionally crafted to FAIL regex
// so AI must handle them
const aiOnlyTitles = [
  'परफेक्ट वर्ल्ड एपिसोड 12',         // Hindi script
  'PERFECT WORLD - WANMEI SHIJIE 33',   // Chinese + English mixed
  'Jian Lai Episode 5',                  // Chinese romanized (Sword of Coming)
  'Wan Jie Du Zun 07',                   // Unknown romanized title
];

async function main() {
  console.log('\n=== AI FALLBACK TEST (regex will fail these) ===');
  console.log('AI active:', !!process.env.GEMINI_API_KEY, '\n');

  for (const title of aiOnlyTitles) {
    const result = await normaliseTitle(title);
    const engine = result?.source?.toUpperCase() || 'FAIL';
    console.log('[' + engine.padEnd(5) + '] "' + title + '"');
    if (result) {
      console.log('        → anime: "' + result.animeName + '" | EP: ' + result.episodeNumber);
    } else {
      console.log('        → Could not parse (regex + AI both failed)');
    }
    console.log();
  }
  process.exit(0);
}

main().catch(e => { console.error(e.message); process.exit(1); });
