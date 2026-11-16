const mongoose = require('mongoose');
const Episode = require('./models/Episode');
require('dotenv').config();

mongoose.connect(process.env.MONGO_URI || process.env.MONGODB_URI).then(async () => {
  // Find episodes with ONLY dailymotion sources (most likely broken older ones)
  const dmOnly = await Episode.aggregate([
    {
      $match: {
        'sources.0': { $exists: true }
      }
    },
    {
      $project: {
        episodeNumber: 1,
        sources: 1,
        allDM: {
          $allElementsTrue: {
            $map: { input: '$sources', in: { $eq: ['$$this.type', 'dailymotion'] } }
          }
        }
      }
    },
    { $match: { allDM: true } },
    { $count: 'total' }
  ]);
  
  // Find episodes with duplicate "4K HLS" sources (the stacking bug we saw)
  const withDupes = await Episode.find({}).then(eps => {
    return eps.filter(ep => {
      const labels = (ep.sources || []).map(s => s.label);
      return labels.length !== new Set(labels).size;
    });
  });
  
  console.log('Episodes with ONLY Dailymotion sources:', dmOnly[0]?.total || 0);
  console.log('Episodes with DUPLICATE sources:', withDupes.length);
  if (withDupes.length > 0) {
    console.log('Sample duplicate episodes:');
    withDupes.slice(0, 3).forEach(e => {
      console.log(' EP', e.episodeNumber, e.sources.map(s => s.label));
    });
  }
  
  // Check total per type distribution
  const typeCounts = await Episode.aggregate([
    { $unwind: '$sources' },
    { $group: { _id: '$sources.type', count: { $sum: 1 } } }
  ]);
  console.log('\nSources by type:');
  typeCounts.forEach(t => console.log(' ', t._id, ':', t.count));
  
  process.exit(0);
}).catch(console.error);
