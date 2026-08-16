const fs = require('fs');

const html = fs.readFileSync('C:/Users/Thoma/.gemini/antigravity-ide/brain/e0f484ba-333f-49b6-82d5-37a8436881f7/.system_generated/steps/433/content.md', 'utf8');

const regex = /<div id="week-list(\d+)"[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/g;
const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const result = [];
let match;
while ((match = regex.exec(html)) !== null) {
  const dayIdx = parseInt(match[1]) - 1;
  const block = match[0];
  const titleRegex = /title="([^"]+)"/g;
  const animes = new Set();
  let tMatch;
  while ((tMatch = titleRegex.exec(block)) !== null) {
    animes.add(tMatch[1]);
  }
  result.push({ day: days[dayIdx], animes: Array.from(animes) });
}

console.log(JSON.stringify(result, null, 2));
