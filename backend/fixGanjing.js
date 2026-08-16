const mongoose = require('mongoose');
const Episode = require('./models/Episode');

async function fixGanjing() {
  await mongoose.connect('mongodb://localhost:27017/donghua_db');
  console.log('Connected to DB');

  const episodes = await Episode.find({ 'sources.label': { $regex: /ganjing/i } });
  let count = 0;

  for (const ep of episodes) {
    let modified = false;
    for (const source of ep.sources) {
      if (/ganjing/i.test(source.label) && source.type === 'dailymotion') {
        source.type = 'iframe';
        source.label = source.label === 'engganjing' ? 'Eng Ganjing' : 'Indo Ganjing';
        if (!source.videoId.startsWith('http')) {
          source.videoId = 'https://www.ganjingworld.com/embed/' + source.videoId;
        }
        modified = true;
      }
    }
    if (modified) {
      ep.markModified('sources');
      await ep.save();
      count++;
    }
  }

  console.log('Fixed ' + count + ' episodes containing bad ganjing sources');
  process.exit();
}
fixGanjing();
