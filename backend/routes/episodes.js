const express = require('express');
const router = express.Router();
const Episode = require('../models/Episode');
const { protect, admin } = require('../middleware/auth');

// @route   GET /api/episodes/latest
// @desc    Get the latest uploaded episodes with anime details
router.get('/latest', async (req, res) => {
  try {
    const episodes = await Episode.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('animeId', 'title slug poster banner description status releaseYear')
      .lean();
    
    // Format the response to match the frontend HeroSlide interface
    const formattedEpisodes = episodes.map(ep => ({
      episode: {
        _id: ep._id,
        title: ep.title,
        episodeNumber: ep.episodeNumber,
        videoId: ep.videoId,
        thumbnail: ep.thumbnail,
        createdAt: ep.createdAt,
        source: ep.source
      },
      anime: ep.animeId ? {
        _id: ep.animeId._id,
        title: ep.animeId.title,
        slug: ep.animeId.slug,
        poster: ep.animeId.poster,
        banner: ep.animeId.banner, // include banner
        description: ep.animeId.description,
        status: ep.animeId.status,
        releaseYear: ep.animeId.releaseYear
      } : null
    }));

    res.json(formattedEpisodes);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/episodes/:animeId
// @desc    Get episodes for a specific anime
router.get('/:animeId', async (req, res) => {
  try {
    const episodes = await Episode.find({ animeId: req.params.animeId }).sort({ episodeNumber: 1 });
    res.json(episodes);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/episodes/single/:id
// @desc    Get single episode by ID
router.get('/single/:id', async (req, res) => {
  try {
    const episode = await Episode.findById(req.params.id);
    if (!episode) return res.status(404).json({ message: 'Episode not found' });
    res.json(episode);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   POST /api/episodes/add
// @desc    Add a new episode
router.post('/add', protect, admin, async (req, res) => {
  const { animeId, episodeNumber, title, videoId, thumbnail, duration } = req.body;
  try {
    const episode = new Episode({ animeId, episodeNumber, title, videoId, thumbnail, duration });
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
    const updatedEpisode = await Episode.findByIdAndUpdate(req.params.id, req.body, { new: true });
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
