const express = require('express');
const router = express.Router();
const Anime = require('../models/Anime');
const { protect, admin } = require('../middleware/auth');

// @route   GET /api/anime
// @desc    Get all anime (with search/pagination). Anime with ZERO episodes are
//          excluded — they have nothing to watch, so showing them in rankings
//          or browse grids only produces empty cards (many also carry a
//          neutral placeholder poster because donghuafun's own image is dead).
router.get('/', async (req, res) => {
  const { search, genre, status, page = 1, limit = 20 } = req.query;
  const query = {};

  if (search) query.title = { $regex: search, $options: 'i' };
  if (genre) query.genres = genre;
  if (status) query.status = status;

  const episodeLookup = {
    $lookup: {
      from         : 'episodes',
      localField   : '_id',
      foreignField : 'animeId',
      as           : '_eps',
    },
  };
  const hasEpisodes = {
    $match: { '_eps.0': { $exists: true } },
  };
  const addMaxEpisode = {
    $addFields: {
      episodeCount: { $max: '$_eps.episodeNumber' },
      lastEpisodeAt: { $max: '$_eps.createdAt' }
    }
  };
  const dropLookup = { $project: { _eps: 0 } };

  try {
    const animeList = await Anime.aggregate([
      { $match: query },
      episodeLookup,
      hasEpisodes,
      addMaxEpisode,
      dropLookup,
      { $sort: { lastEpisodeAt: -1, createdAt: -1 } },
      { $skip: (page - 1) * limit },
      { $limit: limit * 1 },
    ]);

    const countResult = await Anime.aggregate([
      { $match: query },
      episodeLookup,
      hasEpisodes,
      { $count: 'n' },
    ]);
    const count = countResult[0]?.n || 0;

    res.json({
      animeList,
      totalPages: Math.ceil(count / limit),
      currentPage: page
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/anime/:slug
// @desc    Get single anime by slug
router.get('/:slug', async (req, res) => {
  try {
    const anime = await Anime.findOne({ slug: req.params.slug });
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
    const anime = await Anime.findById(req.params.id);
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
    const Episode = require('../models/Episode');
    const anime = await Anime.findOne({ slug: req.params.slug });
    if (!anime) return res.status(404).json({ message: 'Anime not found' });

    const episodes = await Episode.find({ animeId: anime._id })
      .sort({ episodeNumber: 1 });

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
