require('dotenv').config();

const { normaliseTitle, getCacheStats } = require('../services/aiTitleService');

const messyTitles = [
  // Regex should handle these
  'Soul Land Episode 12',
  'BTTH EP 45',
  'Perfect World [HD] Episode 5',
  'Swallowed Star Hindi Dub Ep 3',
  // AI should handle these (if key set)
  '🔥 EP45 Perfect World Hindi Dub Full HD',
  'BTTH ep 12 eng sub 1080p',
  'Swallowed Star S2 EP08',
  'sword of coming ep1 official',
  '✨Soul Land✨ episode 7 4K',
];

async function main() {
  console.log('\n=== HYBRID TITLE PARSER TEST ===');
  console.log('AI active:', !!process.env.GEMINI_API_KEY, '\n');

  for (const title of messyTitles) {
    const result = await normaliseTitle(title);
    if (result) {
      console.log('[' + result.source.toUpperCase().padEnd(5) + '] "' + title + '"');
      console.log('        → anime: "' + result.animeName + '" | EP: ' + result.episodeNumber);
    } else {
      console.log('[FAIL ] "' + title + '"');
      console.log('        → Could not parse');
    }
    console.log();
  }

  console.log('Cache stats:', getCacheStats().size, 'entries cached');
  process.exit(0);
}

main().catch(e => { console.error(e.message); process.exit(1); });
