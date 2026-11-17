const express = require('express');
const router = express.Router();
const Comment = require('../models/Comment');

// @route   POST /api/comments
// @desc    Add a new anonymous comment
// @access  Public
router.post('/', async (req, res) => {
  try {
    const { userName, content, animeId, episodeId } = req.body;

    if (!userName || !content) {
      return res.status(400).json({ message: 'Name and comment are required' });
    }

    const comment = await Comment.create({
      userName,
      content,
      animeId: animeId || null,
      episodeId: episodeId || null,
    });

    res.status(201).json(comment);
  } catch (error) {
    console.error('[CommentRoute] Error:', error.message);
    res.status(500).json({ message: 'Server error while posting comment' });
  }
});

// @route   GET /api/comments/anime/:animeId
// @desc    Get all comments for an anime
router.get('/anime/:animeId', async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60');
    const comments = await Comment.find({ animeId: req.params.animeId })
      .sort({ createdAt: -1 })
      .lean();
    res.json(comments);
  } catch (error) {
    res.status(500).json({ message: 'Server error fetching anime comments' });
  }
});

// @route   GET /api/comments/episode/:episodeId
// @desc    Get all comments for an episode
router.get('/episode/:episodeId', async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60');
    const comments = await Comment.find({ episodeId: req.params.episodeId })
      .sort({ createdAt: -1 })
      .lean();
    res.json(comments);
  } catch (error) {
    res.status(500).json({ message: 'Server error fetching episode comments' });
  }
});

module.exports = router;
