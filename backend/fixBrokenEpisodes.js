/**
 * fixBrokenEpisodes.js
 * 
 * Fixes episodes that have ONLY an old dead Dailymotion source (x*** IDs)
 * by probing all 7 servers on donghuafun.com using the stored donghuafunId.
 * 
 * Run AFTER a full sync has been done (so donghuafunId is populated in the DB).
 * For anime missing donghuafunId, triggers a fresh sync from the catalog.
 */

const mongoose = require('mongoose');
const Episode = require('./models/Episode');
const Anime = require('./models/Anime');
const { fetchPlayConfig, buildSourceFromPlayConfig, getCatalog, scrapeAnimeDetail } = require('./services/donghuafunService');
require('dotenv').config();

const BASE = 'https://donghuafun.com';
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function fixAnimeEpisodes(anime, dfId) {
  const episodes = await Episode.find({ animeId: anime._id }).sort({ episodeNumber: 1 }).lean();
  if (!episodes.length) return { fixed: 0, skipped: 0 };

  let fixed = 0, skipped = 0;

  for (const ep of episodes) {
    const epNum = ep.episodeNumber;
    const nid = epNum; // nid == episode number on donghuafun

    // Try all 7 servers
    for (let sid = 1; sid <= 7; sid++) {
      try {
        const cfg = await fetchPlayConfig(BASE, dfId, sid, nid);
        if (!cfg || !cfg.url) continue;
        if (!cfg.from) continue;

        const source = buildSourceFromPlayConfig(cfg);
        if (!source || !source.videoId) continue;

        // Skip old dead x*** DM IDs — these are what we're trying to replace
        if (source.type === 'dailymotion' && source.videoId.startsWith('x')) continue;

        // Check if we already have this source
        const alreadyHas = (ep.sources || []).some(s =>
          s.label === source.label ||
          (s.type === source.type && s.videoId === source.videoId)
        );

        if (!alreadyHas) {
          // Check if there's an old same-label source to replace
          const oldIdx = (ep.sources || []).findIndex(s => s.label === source.label);
          if (oldIdx !== -1) {
            await Episode.updateOne(
              { _id: ep._id },
              { $set: { [`sources.${oldIdx}`]: source } }
            );
          } else {
            await Episode.updateOne(
              { _id: ep._id },
              { $push: { sources: source } }
            );
          }
          fixed++;
          process.stdout.write(`  ✅ EP${epNum} sid=${sid} (${source.label}): ${source.videoId.slice(0, 40)}\n`);
        }

        await sleep(150);
      } catch (e) {
        // silently skip — server doesn't have this episode
      }
    }
    skipped++;
  }

  return { fixed, skipped };
}

async function main() {
  await mongoose.connect(process.env.MONGO_URI || process.env.MONGODB_URI);
  console.log('✅ Connected to DB\n');

  // Find all episodes with ONLY old dead DM sources
  const allEps = await Episode.find({}, { animeId: 1, sources: 1, episodeNumber: 1 }).lean();
  const brokenByAnime = {};
  for (const ep of allEps) {
    const sources = ep.sources || [];
    const hasOnlyOldDM = sources.length === 1 &&
                          sources[0].type === 'dailymotion' &&
                          sources[0].videoId.startsWith('x');
    if (hasOnlyOldDM) {
      const key = ep.animeId.toString();
      brokenByAnime[key] = (brokenByAnime[key] || 0) + 1;
    }
  }

  const brokenAnimeIds = Object.keys(brokenByAnime);
  const totalBroken = Object.values(brokenByAnime).reduce((a, b) => a + b, 0);
  console.log(`Found ${brokenAnimeIds.length} anime with ${totalBroken} broken episodes\n`);

  // Also get all animes missing donghuafunId to backfill
  const missingId = await Anime.find({ donghuafunId: null }).select('_id title').lean();
  
  if (missingId.length > 0) {
    console.log(`Found ${missingId.length} anime without donghuafunId — backfilling from catalog...\n`);
    const catalogIds = await getCatalog(BASE, 20);
    let backfilled = 0;
    
    for (const dfId of catalogIds) {
      try {
        const detail = await scrapeAnimeDetail(BASE, dfId);
        if (!detail) continue;
        const anime = await Anime.findOne({
          title: { $regex: new RegExp('^' + detail.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i') }
        });
        if (anime && !anime.donghuafunId) {
          await Anime.updateOne({ _id: anime._id }, { donghuafunId: dfId });
          backfilled++;
        }
        await sleep(300);
      } catch { }
    }
    console.log(`Backfilled donghuafunId for ${backfilled} anime\n`);
  }

  let totalFixed = 0, count = 0;

  for (const animeId of brokenAnimeIds) {
    count++;
    const anime = await Anime.findById(animeId).lean();
    if (!anime) continue;

    const dfId = anime.donghuafunId;
    if (!dfId) {
      console.log(`[${count}/${brokenAnimeIds.length}] ⚠️  "${anime.title}" — no donghuafunId, skipping`);
      continue;
    }

    console.log(`[${count}/${brokenAnimeIds.length}] 🔍 "${anime.title}" (dfId=${dfId}) — ${brokenByAnime[animeId]} broken eps`);
    const { fixed } = await fixAnimeEpisodes(anime, dfId);
    totalFixed += fixed;
    console.log(`  → Fixed ${fixed} sources\n`);

    await sleep(300);
  }

  console.log(`\n${'='.repeat(50)}`);
  console.log(`Fixed ${totalFixed} episode sources across ${count} anime`);
  process.exit(0);
}

main().catch(e => {
  console.error(e.message);
  process.exit(1);
});
