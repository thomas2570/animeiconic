/**
 * fixDeadDailymotion.js
 * ─────────────────────────────────────────────────────────────────────────────
 * One-time maintenance script for the "This video cannot be played on this
 * site" problem:
 *
 *   1. Scans every episode's Dailymotion sources against the Dailymotion API
 *      and finds the DEAD ones (deleted uploads — 404).
 *   2. Pulls those dead sources off their episodes (a dead server tab can
 *      never play, on any site — even donghuafun serves the same dead id).
 *   3. For episodes that end up with NO working source, probes donghuafun's
 *      servers 1–7 (via the stored donghuafunId + the detail-page nid map)
 *      and attaches whatever IS alive (Rumble / Ganjing / HLS / a fresh
 *      Dailymotion id).
 *
 * Run with `--fix` to write changes (default is dry-run).
 *
 *   node fixDeadDailymotion.js            # dry run (pull only)
 *   node fixDeadDailymotion.js --fix      # apply
 *   node fixDeadDailymotion.js --fix --probe   # apply + probe donghuafun
 *                                              # servers for live fallbacks
 *                                              # (slow; rate-limited)
 *
 * The donghuafun probe is OPTIONAL: the regular DonghuaFun sync already
 * attaches live fallbacks (Rumble/Ganjing/HLS) and pulls dead sources, so
 * most deployments only need the pull.
 * ─────────────────────────────────────────────────────────────────────────────
 */
require('dotenv').config();
const mongoose = require('mongoose');
const Episode = require('./models/Episode');
const Anime = require('./models/Anime');
const { fetchPlayConfig, buildSourceFromPlayConfig, scrapeAnimeDetail, isDmAlive } = require('./services/donghuafunService');

const BASE = 'https://donghuafun.com';
const FIX = process.argv.includes('--fix');
const PROBE = process.argv.includes('--probe');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  await mongoose.connect(process.env.MONGO_URI || process.env.MONGODB_URI);
  console.log(FIX ? '🔧 FIX MODE — changes will be written' : '👀 DRY RUN — no changes will be written');
  console.log('Loading episodes…');

  const eps = await Episode.find({ sources: { $elemMatch: { type: 'dailymotion' } } })
    .select('animeId episodeNumber sources')
    .lean();
  console.log(`Total episodes with a Dailymotion source: ${eps.length}`);

  // 1. Check every unique DM id once (cached)
  const ids = [...new Set(eps.flatMap((e) => (e.sources || []).filter((s) => s.type === 'dailymotion').map((s) => String(s.videoId))))];
  console.log(`Unique Dailymotion ids: ${ids.length} — checking liveness…`);

  const dead = new Set();
  const concurrency = 20;
  for (let i = 0; i < ids.length; i += concurrency) {
    const batch = ids.slice(i, i + concurrency);
    const res = await Promise.all(batch.map(async (id) => ({ id, alive: await isDmAlive(id) })));
    res.forEach((r) => { if (!r.alive) dead.add(r.id); });
    if ((i + concurrency) % 400 === 0) console.log(`  checked ${Math.min(i + concurrency, ids.length)}/${ids.length} (dead so far: ${dead.size})`);
  }
  console.log(`Dead ids: ${dead.size}`);

  // 2. Find episodes that carry a dead DM source
  const affected = eps.filter((e) => (e.sources || []).some((s) => s.type === 'dailymotion' && dead.has(String(s.videoId))));
  console.log(`Episodes with a dead DM source: ${affected.length}`);

  // Preload anime titles + dfIds
  const animeIds = [...new Set(affected.map((e) => String(e.animeId)))];
  const animes = await Anime.find({ _id: { $in: animeIds } }).select('title donghuafunId').lean();
  const animeById = new Map(animes.map((a) => [String(a._id), a]));

  let pulled = 0, probed = 0, enriched = 0;
  const detailCache = new Map(); // dfId → scrapeAnimeDetail result

  for (let n = 0; n < affected.length; n++) {
    const ep = affected[n];
    const deadIds = (ep.sources || []).filter((s) => s.type === 'dailymotion' && dead.has(String(s.videoId))).map((s) => s.videoId);
    const anime = animeById.get(String(ep.animeId));

    if (FIX) {
      await Episode.updateOne({ _id: ep._id }, { $pull: { sources: { videoId: { $in: deadIds } } } });
    }
    pulled += deadIds.length;

    const remaining = (ep.sources || []).filter((s) => !deadIds.includes(s.videoId));
    const hasLive = remaining.length > 0;

    // 3. Probe donghuafun only when the episode would otherwise have nothing
    //    (opt-in — the regular DF sync already attaches live fallbacks)
    if (PROBE && !hasLive && anime && anime.donghuafunId) {
      probed++;
      try {
        let detail = detailCache.get(anime.donghuafunId);
        if (!detail) {
          detail = await scrapeAnimeDetail(BASE, anime.donghuafunId);
          detailCache.set(anime.donghuafunId, detail);
        }
        const nidMap = {};
        (detail.episodes || []).forEach((e) => { nidMap[e.epNumber] = e.nid; });
        const nid = nidMap[ep.episodeNumber];
        if (nid) {
          for (let sid = 1; sid <= 7; sid++) {
            const cfg = await fetchPlayConfig(BASE, anime.donghuafunId, sid, nid);
            const src = cfg && buildSourceFromPlayConfig(cfg);
            if (!src || !src.videoId) continue;
            if (src.type === 'dailymotion' && !(await isDmAlive(src.videoId))) continue;
            const fresh = await Episode.findById(ep._id).select('sources').lean();
            const exists = (fresh.sources || []).some((s) => s.label === src.label || (s.type === src.type && s.videoId === src.videoId));
            if (!exists) {
              if (FIX) await Episode.updateOne({ _id: ep._id }, { $push: { sources: src } });
              enriched++;
              console.log(`  ➕ "${anime.title}" EP${ep.episodeNumber} ← ${src.label} (${String(src.videoId).slice(0, 18)})`);
            }
            await sleep(200);
          }
        }
      } catch (e) {
        console.warn(`  ⚠️  probe failed for "${anime.title}" EP${ep.episodeNumber}: ${e.message}`);
      }
    }

    if ((n + 1) % 50 === 0) console.log(`  processed ${n + 1}/${affected.length}`);
  }

  console.log(`\n${'='.repeat(56)}`);
  console.log(`Dead DM sources pulled: ${pulled}`);
  console.log(`Episodes probed on donghuafun: ${probed}`);
  console.log(`Live fallback sources attached: ${enriched}`);
  console.log(FIX ? '✅ Fix applied' : '👀 Dry-run — rerun with --fix to apply');
  process.exit(0);
}

main().catch((e) => { console.error('ERR:', e.message); process.exit(1); });
