# Anime Iconic — 3D Donghua Streaming Platform

A modern, high-performance **3D Donghua** discovery and streaming web application built with **Next.js 16**, **Express 5**, and **MongoDB**. Designed for zero-bandwidth media delivery using multi-server embeds, automated episode synchronization, and global edge caching.

---

## Key Features

- **Multi-Server Video Player** — Seamless switching between **Dailymotion**, **Rumble**, **Ganjing**, and **HLS (`.m3u8`)** streams with `hls.js` support.
- **Automated Episode Sync** — Incremental crawler powered by **GitHub Actions** (`workflow_dispatch`) and **cron-job.org**, syncing newly released episodes 4 times daily in ~2–4 minutes without duplicating existing records.
- **Daily Releases & Weekly Schedule** — Dynamic Hero Slider showcasing today's and yesterday's releases alongside an interactive 7-day donghua release calendar.
- **Discovery & Personalization** — Live debounced search, genre & platform filters (`Tencent`, `Youku`, `A-Z List`, `Trending`), local bookmarks, watch history, and episode comments.
- **Edge-Optimized Performance** — Vercel Edge CDN caching (`s-maxage` + `stale-while-revalidate`), Gzip compression, `.lean()` MongoDB projections, and direct CDN image loading (`unoptimized: true`) for high-traffic scalability on free tiers.
- **Admin Control Panel** — Authenticated admin routes for managing series, episodes, metadata enrichment (AniList / Gemini), and manual sync triggers.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Framer Motion, Lucide Icons, `hls.js`, Axios |
| **Backend** | Node.js 20, Express 5, MongoDB & Mongoose, JWT Authentication, `compression`, `cheerio`, `node-cron` |
| **Automation** | GitHub Actions (`crawler.yml`), `cron-job.org` webhook dispatch |
| **Deployment** | Vercel Serverless (Frontend & Backend) + MongoDB Atlas |

---

## Project Structure

```text
├── .github/
│   └── workflows/
│       └── crawler.yml         # Automated incremental episode sync workflow
├── backend/
│   ├── cron/                   # Local node-cron scheduler
│   ├── middleware/             # JWT auth & admin guards
│   ├── models/                 # Mongoose schemas (Anime, Episode, User, Comment)
│   ├── routes/                 # REST API endpoints (/api/anime, /api/episodes, /api/sync, ...)
│   ├── scripts/                # CLI sync runner (runUnifiedSync.js)
│   ├── services/               # Catalog scrapers, metadata & Dailymotion services
│   └── server.js               # Express app & serverless entry point
├── frontend/
│   ├── app/                    # Next.js App Router pages (home, watch, anime, schedule, admin, ...)
│   ├── components/             # UI components (NetflixHero, DaySchedule, Navbar, Sidebar, ...)
│   └── lib/                    # Axios API client & utilities
└── package.json                # Root monorepo dev scripts
```

---

## Local Development

### 1. Install Dependencies
From the repository root:
```bash
npm run install-all
```

### 2. Configure Environment Variables
Create `backend/.env` using `backend/.env.example` as a template:
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
DONGHUAFUN_ENABLED=true
DONGHUAWORLD_ENABLED=true
```

### 3. Run Both Frontend & Backend
```bash
npm run dev
```
- **Frontend:** `http://localhost:3000`
- **Backend API:** `http://localhost:5000` (`/api/health`)

---

## Automated Crawler & Deployment

- **Incremental Sync:** Run `node backend/scripts/runUnifiedSync.js` to sync the latest 5 catalog pages (up to 120 recently updated series), skipping already-synced older episodes while checking the latest episodes for new mirror servers.
- **Full Catalog Sync:** Set `FULL_SYNC=true` (or select `full_sync: true` in GitHub Actions `Run workflow`) to scan the entire catalog.
- **Vercel Hosting:** Both `frontend/` and `backend/` deploy independently on Vercel. Public API routes include `Cache-Control` headers for edge caching, and `compression` is enabled on the Express server.

---

## Disclaimer

No video files are stored or hosted on this server. All media streams are embedded from publicly available third-party providers.
