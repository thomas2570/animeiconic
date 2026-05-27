/**
 * syncEpisodes.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Cron-based scheduler for automatic Dailymotion channel sync.
 *
 * Schedule : every 1 minute  (cron pattern: every-minute)
 *
 * Behaviour:
 *  - Runs an immediate sync on server startup
 *  - Schedules recurring syncs every 1 minute thereafter
 *  - All sync output is written to console with timestamps
 *  - Errors within the sync are contained — the cron job will NOT crash
 * ─────────────────────────────────────────────────────────────────────────────
 */

const cron = require('node-cron');
const { syncVideos } = require('../services/dailymotionService');

// Cron schedule: every 1 minute
const CRON_SCHEDULE = '* * * * *';

/**
 * safeSync
 * ─────────
 * Wrapper around syncVideos() that catches any unhandled rejections so the
 * cron job itself never crashes the process.
 */
const safeSync = async () => {
  try {
    await syncVideos();
  } catch (err) {
    // This should never be reached (syncVideos handles its own errors),
    // but we add an outer guard for total safety.
    console.error('[Cron] ❌ Unhandled error in sync job:', err.message);
  }
};

/**
 * setupSyncCron
 * ─────────────
 * Registers the cron job and runs an initial sync immediately on server start.
 * Called once from server.js.
 */
const setupSyncCron = () => {
  // ── Schedule recurring syncs ─────────────────────────────────────────────
  cron.schedule(CRON_SCHEDULE, () => {
    console.log(`\n[Cron] 🕐 Triggered scheduled sync at ${new Date().toLocaleString()}`);
    safeSync();
  });

  console.log(`[Cron] ✅ Dailymotion Auto-Sync scheduled — runs every 1 minute (${CRON_SCHEDULE})`);

  // ── Run an immediate sync at server startup ──────────────────────────────
  console.log('[Cron] 🚀 Running initial sync on startup...');
  safeSync();
};

module.exports = setupSyncCron;
