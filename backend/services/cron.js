const cron = require('node-cron');
const automationService = require('./automation');

/**
 * setupCronJobs
 * Configures all scheduled tasks for the backend.
 */
const setupCronJobs = () => {
  // Run every 30 minutes
  // Minute: 0, 30
  cron.schedule('0,30 * * * *', () => {
    automationService.fetchNewEpisodes();
  });

  console.log('[Cron] Episode sync job scheduled for every 30 minutes.');
  
  // Optional: Run once on startup for debugging/initial sync
  if (process.env.NODE_ENV === 'development') {
    console.log('[Cron] Running initial sync in development mode...');
    automationService.fetchNewEpisodes();
  }
};

module.exports = setupCronJobs;
