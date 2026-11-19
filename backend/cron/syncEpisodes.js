// @ts-nocheck
/**
 * syncEpisodes.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Cron-based scheduler for automatic Dailymotion channel sync.
 *
 * Schedule : every 15 minutes  (cron: at minute 0/15/30/45 of every hour)
 *
 * Behaviour:
 *  - Runs an immediate sync on server startup
 *  - Schedules recurring syncs every 15 minutes thereafter
 *  - All sync output is written to console with timestamps
 *  - Errors within the sync are contained — the cron job will NOT crash
 * ─────────────────────────────────────────────────────────────────────────────
 */

const cron = require('node-cron');
const { syncVideos } = require('../services/dailymotionService');
const { syncRumbleSources } = require('../services/rumbleService');
const { syncDonghuaStream } = require('../services/donghuastreamService');
const { syncDonghuaFun } = require('../services/donghuafunService');
const { syncDonghuaWorld } = require('../services/donghuaworldService');

// Cron schedule: every 15 minutes (polling more often risks Dailymotion rate limits)
const CRON_SCHEDULE = '*/15 * * * *';

/**
 * safeSync
 * ─────────
 * Wrapper around the sync jobs that catches any unhandled rejections so the
 * cron job itself never crashes the process.
 *
 * Order:
 *   1. Dailymotion sync  — create/update episodes from the DM channel
 *   2. Rumble sync       — attach Rumble as a second server tab on matching
 *                          episodes (requires RUMBLE_CHANNEL in .env)
 *   3. DonghuaStream sync — import donghuastream.org's catalog (requires
 *                           DONGHUASTREAM_ENABLED=true in .env; runs in the
 *                           background so it never blocks the other syncs)
 */
const safeSync = async () => {
  try {
    await syncVideos();
  } catch (err) {
    // This should never be reached (syncVideos handles its own errors),
    // but we add an outer guard for total safety.
    console.error('[Cron] ❌ Unhandled error in Dailymotion sync:', err.message);
  }

  try {
    await syncRumbleSources();
  } catch (err) {
    // Rumble sync must never take down the process either.
    console.error('[Cron] ❌ Unhandled error in Rumble sync:', err.message);
  }

  // DonghuaStream import is heavy (thousands of pages) — only run it when
  // explicitly enabled, and fire-and-forget so the 15-min cron is not held up.
  if (process.env.DONGHUASTREAM_ENABLED === 'true') {
    syncDonghuaStream({ maxEpisodes: Infinity }).catch((err) =>
      console.error('[Cron] ❌ Unhandled error in DonghuaStream sync:', err.message)
    );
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

  console.log(`[Cron] ✅ Dailymotion Auto-Sync scheduled — runs every 15 minutes (${CRON_SCHEDULE})`);

  if (process.env.DONGHUAFUN_ENABLED === 'true' && process.env.DONGHUAWORLD_ENABLED === 'true') {
    const runUnifiedSync = async () => {
      console.log(`\n[Cron] 🕐 Triggered Unified Sync at ${new Date().toLocaleString()}`);
      try {
        await syncDonghuaFun({ maxAnime: 60, maxPages: 3 });
        await syncDonghuaWorld({ maxAnime: 60, maxPages: 3 });
      } catch (err) {
        console.error('[Cron] ❌ Unhandled error in unified sync:', err.message);
      }
    };

    cron.schedule('45 9 * * *', runUnifiedSync, { timezone: 'Asia/Kolkata' });
    cron.schedule('45 12 * * *', runUnifiedSync, { timezone: 'Asia/Kolkata' });
    cron.schedule('35 17 * * *', runUnifiedSync, { timezone: 'Asia/Kolkata' });
    cron.schedule('45 19 * * *', runUnifiedSync, { timezone: 'Asia/Kolkata' });

    console.log(`[Cron] ✅ Unified Auto-Sync scheduled — runs at 9:45 AM, 12:45 PM, 5:35 PM, and 7:45 PM IST`);
  } else {
    if (process.env.DONGHUAFUN_ENABLED === 'true') {
      const runDonghuaFunSync = () => {
        console.log(`\n[Cron] 🕐 Triggered DonghuaFun scheduled sync at ${new Date().toLocaleString()}`);
        syncDonghuaFun({ maxAnime: 60, maxPages: 3 }).catch((err) =>
          console.error('[Cron] ❌ Unhandled error in DonghuaFun sync:', err.message)
        );
      };
      cron.schedule('45 9 * * *', runDonghuaFunSync, { timezone: 'Asia/Kolkata' });
      cron.schedule('45 12 * * *', runDonghuaFunSync, { timezone: 'Asia/Kolkata' });
      cron.schedule('35 17 * * *', runDonghuaFunSync, { timezone: 'Asia/Kolkata' });
      cron.schedule('45 19 * * *', runDonghuaFunSync, { timezone: 'Asia/Kolkata' });
      console.log(`[Cron] ✅ DonghuaFun Auto-Sync scheduled — runs at 9:45 AM, 12:45 PM, 5:35 PM, and 7:45 PM IST`);
    }

    if (process.env.DONGHUAWORLD_ENABLED === 'true') {
      const runDonghuaWorldSync = () => {
        console.log(`\n[Cron] 🕐 Triggered DonghuaWorld scheduled sync at ${new Date().toLocaleString()}`);
        syncDonghuaWorld({ maxAnime: 60, maxPages: 3 })
          .catch((err) =>
            console.error('[Cron] ❌ Unhandled error in DonghuaWorld sync:', err.message)
          );
      };
      cron.schedule('45 9 * * *', runDonghuaWorldSync, { timezone: 'Asia/Kolkata' });
      cron.schedule('45 12 * * *', runDonghuaWorldSync, { timezone: 'Asia/Kolkata' });
      cron.schedule('35 17 * * *', runDonghuaWorldSync, { timezone: 'Asia/Kolkata' });
      cron.schedule('45 19 * * *', runDonghuaWorldSync, { timezone: 'Asia/Kolkata' });
      console.log(`[Cron] ✅ DonghuaWorld Auto-Sync scheduled — runs at 9:45 AM, 12:45 PM, 5:35 PM, and 7:45 PM IST`);
    }
  }


  // ── Run an immediate sync at server startup ──────────────────────────────
  console.log('[Cron] 🚀 Running initial sync on startup...');
  safeSync();

  if (process.env.DONGHUAFUN_ENABLED === 'true' && process.env.DONGHUAWORLD_ENABLED === 'true') {
    console.log('[Cron] 🚀 Running initial Unified sync on startup...');
    (async () => {
      try {
        await syncDonghuaFun({ maxAnime: 60, maxPages: 3 });
        await syncDonghuaWorld({ maxAnime: 60, maxPages: 3 });
      } catch (err) {
        console.error('[Cron] ❌ Unhandled error in initial unified sync:', err.message);
      }
    })();
  } else {
    if (process.env.DONGHUAFUN_ENABLED === 'true') {
      console.log('[Cron] 🚀 Running initial DonghuaFun sync on startup...');
      syncDonghuaFun({ maxAnime: Infinity }).catch((err) =>
        console.error('[Cron] ❌ Unhandled error in DonghuaFun sync:', err.message)
      );
    }

    if (process.env.DONGHUAWORLD_ENABLED === 'true') {
      console.log('[Cron] 🚀 Running initial DonghuaWorld sync on startup...');
      syncDonghuaWorld({ maxAnime: Infinity }).catch((err) =>
        console.error('[Cron] ❌ Unhandled error in DonghuaWorld sync:', err.message)
      );
    }
  }
};

module.exports = setupSyncCron;
