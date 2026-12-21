const express = require('express');
const router = express.Router();
const Anime = require('../models/Anime');
const { protect, admin } = require('../middleware/auth');

const _animeListCache = new Map();
const ANIME_CACHE_TTL_MS = 5 * 60 * 1000;

// @route   GET /api/anime
// @desc    Get all anime (with search/pagination). Anime with ZERO episodes are
//          excluded — they have nothing to watch, so showing them in rankings
//          or browse grids only produces empty cards.
router.get('/', async (req, res) => {
  const { search, genre, status, page = 1, limit = 20 } = req.query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(500, Math.max(1, parseInt(limit, 10) || 20));
  const query = {};

  if (search) query.title = { $regex: search, $options: 'i' };
  if (genre) query.genres = genre;
  if (status) query.status = status;

  const isCacheable = !search;
  const cacheKey = `${genre || ''}|${status || ''}|${pageNum}|${limitNum}`;

  try {
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');

    if (isCacheable) {
      const hit = _animeListCache.get(cacheKey);
      if (hit && Date.now() - hit.at < ANIME_CACHE_TTL_MS) {
        return res.json(hit.data);
      }
    }

    const episodeLookup = {
      $lookup: {
        from: 'episodes',
        let: { aid: '$_id' },
        pipeline: [
          { $match: { $expr: { $eq: ['$animeId', '$$aid'] } } },
          { $project: { _id: 0, episodeNumber: 1, updatedAt: 1, createdAt: 1 } },
        ],
        as: '_eps',
      },
    };
    const hasEpisodes = {
      $match: { '_eps.0': { $exists: true } },
    };
    const addMaxEpisode = {
      $addFields: {
        episodeCount: { $max: '$_eps.episodeNumber' },
        lastEpisodeAt: { $max: { $ifNull: ['$_eps.updatedAt', '$_eps.createdAt'] } },
      },
    };
    const dropLookup = { $project: { _eps: 0 } };

    const [animeList, countResult] = await Promise.all([
      Anime.aggregate([
        { $match: query },
        episodeLookup,
        hasEpisodes,
        addMaxEpisode,
        dropLookup,
        { $sort: { lastEpisodeAt: -1, createdAt: -1 } },
        { $skip: (pageNum - 1) * limitNum },
        { $limit: limitNum },
      ]),
      Anime.aggregate([
        { $match: query },
        episodeLookup,
        hasEpisodes,
        { $count: 'n' },
      ]),
    ]);

    const count = countResult[0]?.n || 0;
    const payload = {
      animeList,
      totalAnime: count,
      totalPages: Math.ceil(count / limitNum),
      currentPage: pageNum,
    };

    if (isCacheable) {
      _animeListCache.set(cacheKey, { at: Date.now(), data: payload });
    }

    res.json(payload);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

const DONGHUAFUN_SCHEDULE = {
  "Monday": [
    "Renegade Immortal",
    "Swallowed star",
    "Lingwu Continent",
    "The Eternal Supreme : Li Yunxiao",
    "To Be Winner",
    "Under the Gate",
    "Delta: Creator Player"
  ],
  "Tuesday": [
    "Spirit Realm Walker",
    "Shrouding the Heavens",
    "A Will Eternal Season 4",
    "Swallowed star",
    "Gu An",
    "Ascendants of the Nine Suns",
    "Aliens Among Immortals"
  ],
  "Wednesday": [
    "A Will Eternal Season 4",
    "Big Brother",
    "The Supreme Dantian",
    "Urban Miracle Doctor",
    "Raised by Demons: Panda Li",
    "Under the Gate",
    "Slay the Gods Season 2",
    "Shrouding the Heavens",
    "Peerless battle spirit"
  ],
  "Thursday": [
    "Jade Dynasty Season 4",
    "Oriental Martial Academy",
    "Against the Gods",
    "Spirit Realm Walker",
    "Big Brother",
    "Primeval Overlord",
    "Asura Season 2",
    "Perfect World",
    "Alchemy Supreme",
    "My Tomb Can Nourish Cultivation",
    "Peerless battle spirit",
    "Slay the Gods Season 2",
    "Ever Night"
  ],
  "Friday": [
    "Soul Land 2 The Peerless Tang Clan",
    "The Demon hunter",
    "The Great Ruler",
    "Dao of the Bizarre Immortal",
    "Jade Dynasty Season 4",
    "The Great Ruler: Chibi Version",
    "Lingwu Continent",
    "Divine Love 2",
    "Perfect World",
    "Stay Low Profile, Sect Chief",
    "My Junior Uncle Cannot Be This Strong",
    "Heaven Sealing Contract"
  ],
  "Saturday": [
    "Martial Universe Season 7",
    "Dao of the Bizarre Immortal",
    "Soul Land 2 The Peerless Tang Clan",
    "Beyond Time’s Gaze",
    "A Good Day to Ascend",
    "The Eternal Supreme : Li Yunxiao",
    "My Junior Uncle Cannot Be This Strong"
  ],
  "Sunday": [
    "Renegade Immortal",
    "Tales of Herding Gods",
    "Beyond Time’s Gaze",
    "Golden Curse",
    "Primeval Overlord",
    "Urban Miracle Doctor",
    "Memory Management Bureau",
    "In Search of Gods"
  ]
};

// In-memory cache for schedule (refreshed every 10 minutes)
let _cachedSchedule = null;
let _cachedScheduleAt = 0;

// @route   GET /api/anime/schedule
// @desc    Get weekly release schedule (Day-wise donghua releases)
router.get('/schedule', async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
    const now = Date.now();
    if (_cachedSchedule && now - _cachedScheduleAt < 10 * 60 * 1000) {
      return res.json(_cachedSchedule);
    }

    const Episode = require('../models/Episode');

    // 1. Fetch all anime in 1 single fast query
    const allDbAnimes = await Anime.find({})
      .select('title slug poster banner status releaseYear rating genres')
      .lean();

    const animeMap = new Map();
    const animeById = new Map();
    for (const a of allDbAnimes) {
      animeById.set(a._id.toString(), a);
      if (a.title) animeMap.set(a.title.toLowerCase().trim(), a);
    }

    const findAnime = (title) => {
      const clean = title.toLowerCase().trim();
      if (animeMap.has(clean)) return animeMap.get(clean);
      for (const [key, val] of animeMap.entries()) {
        if (key.includes(clean) || clean.includes(key)) return val;
      }
      return null;
    };

    const matchedAnimeIds = [];
    const animeByScheduleTitle = new Map();

    for (const [day, titles] of Object.entries(DONGHUAFUN_SCHEDULE)) {
      for (const title of titles) {
        const found = findAnime(title);
        // Completed donghua belong in A-Z List, not the weekly airing schedule
        if (found && found.status !== 'Completed') {
          matchedAnimeIds.push(found._id);
          animeByScheduleTitle.set(title, found);
        }
      }
    }

    // 2. Fetch latest episode for each matched anime + auto-discover any Ongoing
    //    anime that received a brand-new episode in the last 14 days
    const since = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
    const [latestEps, recentEps] = await Promise.all([
      Episode.aggregate([
        { $match: { animeId: { $in: matchedAnimeIds } } },
        { $sort: { animeId: 1, episodeNumber: -1 } },
        {
          $group: {
            _id: '$animeId',
            episodeId: { $first: '$_id' },
            episodeNumber: { $first: '$episodeNumber' },
            createdAt: { $first: '$createdAt' },
            updatedAt: { $first: '$updatedAt' },
          },
        },
      ]),
      Episode.aggregate([
        { $match: { createdAt: { $gte: since } } },
        { $sort: { episodeNumber: -1, createdAt: -1 } },
        {
          $group: {
            _id: '$animeId',
            episodeId: { $first: '$_id' },
            episodeNumber: { $first: '$episodeNumber' },
            createdAt: { $first: '$createdAt' },
            updatedAt: { $first: '$updatedAt' },
          },
        },
      ]),
    ]);

    const epMap = new Map();
    for (const ep of [...latestEps, ...recentEps]) {
      epMap.set(ep._id.toString(), {
        _id: ep.episodeId,
        episodeNumber: ep.episodeNumber,
        createdAt: ep.createdAt,
        updatedAt: ep.updatedAt,
      });
    }

    const result = {};
    const seenByDay = {};
    for (const [day, titles] of Object.entries(DONGHUAFUN_SCHEDULE)) {
      result[day] = [];
      seenByDay[day] = new Set();
      for (const title of titles) {
        const anime = animeByScheduleTitle.get(title);
        if (anime && anime.status !== 'Completed' && !seenByDay[day].has(anime._id.toString())) {
          seenByDay[day].add(anime._id.toString());
          result[day].push({
            anime,
            latestEpisode: epMap.get(anime._id.toString()) || null,
          });
        }
      }
    }

    // Auto-include any Ongoing anime that aired a new episode in the last 14 days
    for (const rep of recentEps) {
      const anime = animeById.get(rep._id.toString());
      if (!anime || anime.status === 'Completed') continue;
      const day = new Date(rep.createdAt).toLocaleDateString('en-US', {
        weekday: 'long',
        timeZone: 'Asia/Kolkata',
      });
      if (result[day] && !seenByDay[day].has(anime._id.toString())) {
        seenByDay[day].add(anime._id.toString());
        result[day].push({
          anime,
          latestEpisode: epMap.get(anime._id.toString()) || null,
        });
      }
    }

    _cachedSchedule = result;
    _cachedScheduleAt = now;

    res.json(result);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/anime/:slug
// @desc    Get single anime by slug
router.get('/:slug', async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=1800');
    const anime = await Anime.findOne({ slug: req.params.slug }).lean();
    if (!anime) return res.status(404).json({ message: 'Anime not found' });
    res.json(anime);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/anime/id/:id
// @desc    Get single anime by ID
router.get('/id/:id', async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=1800');
    const anime = await Anime.findById(req.params.id).lean();
    if (!anime) return res.status(404).json({ message: 'Anime not found' });
    res.json(anime);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/anime/:slug/episodes
// @desc    Get all episodes for an anime by slug (convenience endpoint)
router.get('/:slug/episodes', async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'public, s-maxage=180, stale-while-revalidate=900');
    const Episode = require('../models/Episode');
    const anime = await Anime.findOne({ slug: req.params.slug }).lean();
    if (!anime) return res.status(404).json({ message: 'Anime not found' });

    const episodes = await Episode.find({ animeId: anime._id })
      .select('title episodeNumber videoId thumbnail duration sources createdAt updatedAt')
      .sort({ episodeNumber: 1 })
      .lean();

    res.json({ anime, episodes });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   POST /api/anime
// @desc    Create new anime
router.post('/', protect, admin, async (req, res) => {
  try {
    const anime = new Anime(req.body);
    const savedAnime = await anime.save();
    res.status(201).json(savedAnime);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// @route   PUT /api/anime/:id
// @desc    Update anime
router.put('/:id', protect, admin, async (req, res) => {
  try {
    const updatedAnime = await Anime.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(updatedAnime);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// @route   DELETE /api/anime/:id
// @desc    Delete anime
router.delete('/:id', protect, admin, async (req, res) => {
  try {
    await Anime.findByIdAndDelete(req.params.id);
    res.json({ message: 'Anime deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   POST /api/anime/:id/fetch-metadata
// @desc    Manually trigger metadata fetch for a specific anime (admin only)
router.post('/:id/fetch-metadata', protect, admin, async (req, res) => {
  try {
    const anime = await Anime.findById(req.params.id);
    if (!anime) return res.status(404).json({ message: 'Anime not found' });

    // Reset the flag so enrichAnimeMetadata will run again
    await Anime.findByIdAndUpdate(anime._id, { metadataFetched: false });
    anime.metadataFetched = false;

    const { enrichAnimeMetadata } = require('../services/animeMetadataService');
    await enrichAnimeMetadata(anime);

    const updated = await Anime.findById(anime._id);
    res.json({
      message: 'Metadata fetched successfully',
      source : updated.metadataSource,
      anime  : updated,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
