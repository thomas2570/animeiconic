require('dotenv').config();
const { parseTitle } = require('../utils/parser');

const testCases = [
  // Should parse correctly
  { input: 'Sword of Coming Episode 1',       expect: { anime: 'Sword of Coming',            ep: 1  } },
  { input: 'Perfect World EP45',              expect: { anime: 'Perfect World',              ep: 45 } },
  { input: 'Soul Land S2 Episode 5',          expect: { anime: 'Soul Land',                  ep: 5  } },
  { input: 'BTTH EP 45',                      expect: { anime: 'Battle Through The Heavens', ep: 45 } },
  { input: 'BTHH episode 10',                 expect: { anime: 'Battle Through The Heavens', ep: 10 } },
  { input: 'Soul land episode 1',             expect: { anime: 'Soul Land',                  ep: 1  } },
  { input: 'Soul Land episode 01',            expect: { anime: 'Soul Land',                  ep: 1  } },
  { input: 'Perfect World [HD] Episode 5',    expect: { anime: 'Perfect World',              ep: 5  } },
  { input: 'Swallowed Star Hindi Dub Ep 3',   expect: { anime: 'Swallowed Star',             ep: 3  } },
  { input: 'Battle through the heavens 11',   expect: { anime: 'Battle through the heavens', ep: 11 } },
  // Should NOT map to BTTH
  { input: 'Sword of coming',                 expect: null },
  { input: 'BTTH new episode preview',        expect: null },
];

console.log('\n=== PARSER TEST RESULTS ===\n');
let passed = 0, failed = 0;

for (const tc of testCases) {
  const result = parseTitle(tc.input);
  const animeName = result?.animeName || null;
  const ep        = result?.episodeNumber || null;

  const animeOk = tc.expect === null
    ? result === null
    : animeName?.toLowerCase() === tc.expect.anime.toLowerCase();
  const epOk = tc.expect === null
    ? result === null
    : ep === tc.expect.ep;

  const ok = animeOk && epOk;
  if (ok) passed++;
  else failed++;

  const status = ok ? '✅' : '❌';
  console.log(status + ' "' + tc.input + '"');
  if (!ok) {
    console.log('   Expected: ' + (tc.expect ? 'anime="' + tc.expect.anime + '" ep=' + tc.expect.ep : 'null'));
    console.log('   Got     : ' + (result ? 'anime="' + animeName + '" ep=' + ep : 'null'));
  }
}

console.log('\n' + passed + '/' + (passed + failed) + ' tests passed');
process.exit(failed > 0 ? 1 : 0);
