const express = require('express');
const router = express.Router();
const Episode = require('../models/Episode');
const Anime = require('../models/Anime');
const { protect, admin } = require('../middleware/auth');

/**
 * buildSources
 * ─────────────
 * Builds the episode `sources` array (multi-server support, like the
 * Dailymotion + Rumble tabs on luciferdonghua).
 *
 * The primary source is ALWAYS derived from the legacy `videoId` field, then
 * any extra sources passed in the request body are appended.
 *
 * @param {string}  videoId        Primary video (Dailymotion ID, iframe, or URL)
 * @param {Array}   extraSources   Optional extra sources [{ label, type, videoId }]
 * @returns {Array}                Normalised sources array
 */
const buildSources = (videoId, extraSources) => {
  const primary = [];

  if (videoId) {
    const v = String(videoId).trim();
    if (v) {
      const type = v.startsWith('<') || v.includes('iframe')
        ? 'iframe'
        : /^https?:\/\//i.test(v) ? 'video' : 'dailymotion';
      primary.push({
        label  : type === 'dailymotion' ? 'Dailymotion' : type === 'iframe' ? 'Embed' : 'Direct',
        type,
        videoId: v,
      });
    }
  }

  if (!Array.isArray(extraSources)) return primary;

  const extras = extraSources
    .filter((s) => s && typeof s === 'object' && s.videoId)
    .map((s) => ({
      label  : String(s.label || '').trim() || 'Server',
      type   : ['dailymotion', 'iframe', 'video'].includes(s.type) ? s.type : 'iframe',
      videoId: String(s.videoId).trim(),
    }))
    .filter((s) => s.videoId);

  return [...primary, ...extras];
};

const _latestEpsCache = new Map();
const LATEST_CACHE_TTL_MS = 5 * 60 * 1000;

// @route   GET /api/episodes/latest
// @desc    Get the latest updated anime (one card per anime, newest episode
//          first) — mirrors donghuafun's "Last Update" home section.
router.get('/latest', async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
    const limit = Math.min(parseInt(req.query.limit, 10) || 20, 100);

    const hit = _latestEpsCache.get(limit);
    if (hit && Date.now() - hit.at < LATEST_CACHE_TTL_MS) {
      return res.json(hit.data);
    }

    // One episode per anime: pick the episode with the highest episode number
    // for each anime, then order anime by when that episode was last touched
    // (updatedAt — the import re-touches episodes when it attaches new servers,
    // so updatedAt is the closest signal we have to "recently updated").
    const episodes = await Episode.aggregate([
      {
        $sort: { animeId: 1, episodeNumber: -1, createdAt: -1 },
      },
      {
        $group: {
          _id        : '$animeId',
          _episode   : { $first: '$_id' },
          episodeNumber: { $first: '$episodeNumber' },
          title      : { $first: '$title' },
          thumbnail  : { $first: '$thumbnail' },
          videoId    : { $first: '$videoId' },
          source     : { $first: '$source' },
          updatedAt  : { $first: '$updatedAt' },
          createdAt  : { $first: '$createdAt' },
        },
      },
      { $sort: { createdAt: -1, updatedAt: -1 } },
      { $limit: limit },
    ]);

    const animeIds = episodes.map((e) => e._id);
    const animes = await Anime.find({ _id: { $in: animeIds } })
      .select('title slug poster banner description status releaseYear rating')
      .lean();
    const animeById = new Map(animes.map((a) => [a._id.toString(), a]));

    const formattedEpisodes = episodes.map((ep) => ({
      episode: {
        _id           : ep._episode,
        title         : ep.title,
        episodeNumber : ep.episodeNumber,
        videoId       : ep.videoId,
        thumbnail     : ep.thumbnail,
        updatedAt     : ep.updatedAt,
        createdAt     : ep.createdAt,
        source        : ep.source,
      },
      anime: animeById.get(ep._id.toString()) || null,
    }));

    _latestEpsCache.set(limit, { at: Date.now(), data: formattedEpisodes });
    res.json(formattedEpisodes);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/episodes/admin-list
// @desc    Fast paginated episode list for Admin Control Panel
router.get('/admin-list', async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 50));
    const search = (req.query.search || '').trim();

    let query = {};
    if (search) {
      const matchingAnime = await Anime.find({ title: { $regex: search, $options: 'i' } }).select('_id');
      const animeIds = matchingAnime.map((a) => a._id);
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { animeId: { $in: animeIds } },
      ];
    }

    const [total, episodes] = await Promise.all([
      Episode.countDocuments(query),
      Episode.find(query)
        .sort({ updatedAt: -1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('animeId', 'title poster slug')
        .lean(),
    ]);

    const formatted = episodes.map((ep) => ({
      ...ep,
      animeName: ep.animeId?.title || 'Unknown Anime',
      animePoster: ep.animeId?.poster || '',
      animeSlug: ep.animeId?.slug || '',
    }));

    res.json({
      episodes: formatted,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/episodes/:animeId
// @desc    Get episodes for a specific anime
router.get('/:animeId', async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'public, s-maxage=180, stale-while-revalidate=900');
    const episodes = await Episode.find({ animeId: req.params.animeId })
      .select('title episodeNumber videoId thumbnail duration sources createdAt updatedAt')
      .sort({ episodeNumber: 1 })
      .lean();
    res.json(episodes);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/episodes/single/:id
// @desc    Get single episode by ID (supports Episode ID or Anime ID fallback)
router.get('/single/:id', async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'public, s-maxage=180, stale-while-revalidate=900');
    let episode = null;
    const mongoose = require('mongoose');
    if (mongoose.Types.ObjectId.isValid(req.params.id)) {
      episode = await Episode.findById(req.params.id).lean();
      if (!episode) {
        // Fallback: If passed an anime ID, get the latest episode for that anime
        episode = await Episode.findOne({ animeId: req.params.id }).sort({ episodeNumber: -1 }).lean();
      }
    }
    if (!episode) return res.status(404).json({ message: 'Episode not found' });
    res.json(episode);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   POST /api/episodes/add
// @desc    Add a new episode
router.post('/add', protect, admin, async (req, res) => {
  const { animeId, episodeNumber, title, videoId, thumbnail, duration, description, sources } = req.body;
  try {
    const episode = new Episode({
      animeId, episodeNumber, title, videoId, thumbnail, duration, description,
      sources: buildSources(videoId, sources),
    });
    const savedEpisode = await episode.save();
    res.status(201).json(savedEpisode);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// @route   PUT /api/episodes/:id
// @desc    Update an episode
router.put('/:id', protect, admin, async (req, res) => {
  try {
    const existing = await Episode.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Episode not found' });

    const { sources, ...fields } = req.body;
    const videoId = fields.videoId ?? existing.videoId;

    const updatedEpisode = await Episode.findByIdAndUpdate(
      req.params.id,
      { ...fields, videoId, sources: buildSources(videoId, sources) },
      { new: true }
    );
    res.json(updatedEpisode);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// @route   DELETE /api/episodes/:id
// @desc    Delete an episode
router.delete('/:id', protect, admin, async (req, res) => {
  try {
    await Episode.findByIdAndDelete(req.params.id);
    res.json({ message: 'Episode deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
