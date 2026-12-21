// @ts-nocheck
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

const path      = require('path');
const dns       = require('dns');

// Load environment variables from backend/.env or cwd
require('dotenv').config({ path: path.join(__dirname, '.env') });
require('dotenv').config();

const express   = require('express');
const mongoose  = require('mongoose');
const cors      = require('cors');

// DNS override: Only needed on local Windows machines to bypass local ISP SRV blocks.
// Cloud environments like Vercel/AWS Lambda have their own managed internal DNS.
if (!process.env.VERCEL) {
  try {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  } catch {
    // DNS override fallback
  }
}

const setupSyncCron = require('./cron/syncEpisodes');
const compression = require('compression');

const app = express();

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(compression());
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));

// ── Database Connection ───────────────────────────────────────────────────────
let lastDbError = null;
let cachedPromise = null;

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (cachedPromise) return cachedPromise;

  const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!uri) {
    const msg = 'MONGODB_URI environment variable is missing';
    lastDbError = msg;
    console.error('❌ ' + msg);
    throw new Error(msg);
  }

  cachedPromise = mongoose.connect(uri, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 8000,
    socketTimeoutMS: 45000,
  }).then((m) => {
    lastDbError = null;
    console.log('✅  MongoDB Connected');
    return m.connection;
  }).catch((err) => {
    cachedPromise = null;
    const errorMsg = err instanceof Error ? err.message : String(err);
    lastDbError = errorMsg;
    console.error('❌  MongoDB Connection Error:', errorMsg);
    throw err;
  });

  return cachedPromise;
};

// Initial non-blocking connect attempt
if (process.env.MONGODB_URI || process.env.MONGO_URI) {
  connectDB().catch(() => {});
}

// Middleware to ensure DB connection is ready before executing queries
app.use(async (req, res, next) => {
  if (req.path === '/api/health') return next();
  try {
    if (mongoose.connection.readyState !== 1) {
      await connectDB();
    }
    next();
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return res.status(500).json({
      error: 'Database connection failed',
      message: errorMsg,
      lastDbError,
    });
  }
});

// ── API Routes ────────────────────────────────────────────────────────────────
app.use('/api/auth',     require('./routes/auth'));
app.use('/api/anime',    require('./routes/anime'));
app.use('/api/episodes', require('./routes/episodes'));
app.use('/api/upload',   require('./routes/upload'));
app.use('/api/user',     require('./routes/user'));
app.use('/api/comments', require('./routes/commentRoutes'));
app.use('/api/contact',  require('./routes/contact'));

// Dailymotion sync endpoints (trigger + status + token-test)
app.use('/api/sync',     require('./routes/sync'));

// ── Root welcome route ────────────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({
    name: 'Anime Iconic API',
    status: 'online',
    message: 'Backend is running smoothly!',
    health: '/api/health',
  });
});

// ── Health check ──────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI || '';
  res.json({
    status   : 'ok',
    timestamp: new Date().toISOString(),
    node     : process.version,
    env      : process.env.NODE_ENV || 'development',
    dbState  : mongoose.connection.readyState,
    hasMongoUri: !!uri,
    lastDbError,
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
