/**
 * commonContentService.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Keeps the catalog to content that is COMMON to both source sites
 * (donghuafun.com + donghuaworld.com).
 *
 * Anime get two identity fields from the syncs:
 *   - donghuafunId   → set by donghuafunService for every show on donghuafun
 *   - donghuaworldId → set by donghuaworldService for every show on donghuaworld
 *
 * pruneNonCommon() deletes anime that exist on ONLY ONE of the two sites:
 *   - donghuafunId set  + donghuaworldId missing → DonghuaFun-only  → deleted
 *   - donghuaworldId set + donghuafunId missing  → DonghuaWorld-only → deleted
 * Anime with BOTH ids (or neither, e.g. legacy/user entries) are left alone.
 *
 * SAFETY: only call this AFTER both site syncs have completed successfully,
 * otherwise a show that IS common may be missing its second id and get
 * wrongly deleted.
 * ─────────────────────────────────────────────────────────────────────────────
 */

const Anime = require('../models/Anime');
const Episode = require('../models/Episode');

/**
 * pruneNonCommon
 * Deletes anime present on only one of the two sites (+ their orphan episodes).
 *
 * @param {object} [options]
 * @param {boolean} [options.dryRun=false]  report only, don't delete
 * @param {boolean} [options.force=false]   require explicit opt-in
 * @returns {Promise<{ dfOnly: number, dwOnly: number, episodes: number }>}
 */
const pruneNonCommon = async ({ dryRun = false, force = false } = {}) => {
  if (!force) {
    console.log('[CommonContent] Prune skipped — pass force=true to actually delete.');
    return { dfOnly: 0, dwOnly: 0, episodes: 0, skipped: true };
  }

  // DonghuaFun-only shows: have a REAL donghuafunId ($exists + $ne null — a
  // plain $ne would also match docs where the field is MISSING) and no
  // donghuaworldId (null, '' or missing all count as "not on donghuaworld").
  const dfOnly = await Anime.find({
    donghuafunId: { $exists: true, $ne: null },
    donghuaworldId: { $in: [null, ''] },
  }).select('_id title').lean();

  // DonghuaWorld-only shows: have a REAL donghuaworldId and no donghuafunId
  // (null or missing).
  const dwOnly = await Anime.find({
    donghuaworldId: { $exists: true, $ne: null, $ne: '' },
    donghuafunId: { $in: [null] },
  }).select('_id title').lean();

  const toDelete = [...dfOnly, ...dwOnly];
  const ids = toDelete.map((a) => a._id);

  const epCount = await Episode.countDocuments({ animeId: { $in: ids } });

  console.log(`[CommonContent] Found ${dfOnly.length} DonghuaFun-only + ${dwOnly.length} DonghuaWorld-only anime (${epCount} episodes)`);
  if (dryRun) {
    toDelete.slice(0, 15).forEach((a) => console.log(`  [dry] would delete: ${a.title}`));
    return { dfOnly: dfOnly.length, dwOnly: dwOnly.length, episodes: epCount, dryRun: true };
  }

  // Delete orphan episodes first, then the anime records
  const epDel = await Episode.deleteMany({ animeId: { $in: ids } });
  const anDel = await Anime.deleteMany({ _id: { $in: ids } });

  toDelete.forEach((a) => console.log(`  🗑  deleted: ${a.title}`));

  console.log(
    `[CommonContent] ✅ Pruned ${anDel.deletedCount} anime + ${epDel.deletedCount} episodes — only common content remains`
  );

  return { dfOnly: dfOnly.length, dwOnly: dwOnly.length, episodes: epDel.deletedCount };
};

module.exports = { pruneNonCommon };
