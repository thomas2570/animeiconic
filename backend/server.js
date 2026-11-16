/**
 * server.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Entry point for the 3D Donghua backend.
 *
 * Startup sequence:
 *  1. Connect to MongoDB
 *  2. Register Express routes
 *  3. Start HTTP server
 *  4. Launch Dailymotion auto-sync cron job
 * ─────────────────────────────────────────────────────────────────────────────
 */

require('dotenv').config();

const express   = require('express');
const mongoose  = require('mongoose');
const cors      = require('cors');
const path      = require('path');

const setupSyncCron = require('./cron/syncEpisodes');

const app = express();

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));

// ── Database Connection ───────────────────────────────────────────────────────
const MONGO_URI = process.env.MONGODB_URI || process.env.MONGO_URI;

if (!MONGO_URI) {
  console.error('❌  MONGODB_URI is not set in environment variables.');
} else if (mongoose.connection.readyState === 0) {
  mongoose
    .connect(MONGO_URI)
    .then(() => console.log('✅  MongoDB Connected'))
    .catch((err) => {
      console.error('❌  MongoDB Connection Error:', err.message);
    });
}

// ── API Routes ────────────────────────────────────────────────────────────────
app.use('/api/auth',     require('./routes/auth'));
app.use('/api/anime',    require('./routes/anime'));
app.use('/api/episodes', require('./routes/episodes'));
app.use('/api/upload',   require('./routes/upload'));
app.use('/api/user',     require('./routes/user'));
app.use('/api/comments', require('./routes/commentRoutes'));

// Dailymotion sync endpoints (trigger + status + token-test)
app.use('/api/sync',     require('./routes/sync'));

// ── Health check ──────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    status   : 'ok',
    timestamp: new Date().toISOString(),
    node     : process.version,
    env      : process.env.NODE_ENV || 'development',
  });
});

// ── Global Error Handler ──────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('[Server Error]', err.stack);
  res.status(500).json({
    message: 'Something went wrong!',
    error  : process.env.NODE_ENV === 'development' ? err.message : undefined,
  });
});

// ── Start Server ──────────────────────────────────────────────────────────────
if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 5000;

  app.listen(PORT, () => {
    console.log(`\n${'═'.repeat(50)}`);
    console.log(`🚀  3D Donghua Backend running on port ${PORT}`);
    console.log(`    Environment : ${process.env.NODE_ENV || 'development'}`);
    console.log(`    Health      : http://localhost:${PORT}/api/health`);
    console.log(`    Manual Sync : POST http://localhost:${PORT}/api/sync`);
    console.log(`${'═'.repeat(50)}\n`);

    // Launch Dailymotion auto-sync cron in local/standalone mode
    setupSyncCron();
  });
}

module.exports = app;
