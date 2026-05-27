const express = require('express');
const router = express.Router();
const User = require('../models/User');
const { protect } = require('../middleware/auth');

// @route   GET /api/user/watchlist
// @desc    Get user's watchlist
router.get('/watchlist', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).populate('watchlist');
    res.json(user.watchlist);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   POST /api/user/watchlist
// @desc    Add/Remove anime from watchlist
router.post('/watchlist', protect, async (req, res) => {
  const { animeId } = req.body;
  try {
    const user = await User.findById(req.user._id);
    const index = user.watchlist.indexOf(animeId);
    
    if (index === -1) {
      user.watchlist.push(animeId);
    } else {
      user.watchlist.splice(index, 1);
    }
    
    await user.save();
    res.json(user.watchlist);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/user/history
// @desc    Get user's watch history
router.get('/history', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).populate('history.animeId history.episodeId');
    res.json(user.history);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   POST /api/user/history
// @desc    Add episode to watch history
router.post('/history', protect, async (req, res) => {
  const { animeId, episodeId } = req.body;
  try {
    const user = await User.findById(req.user._id);
    // Remove if already exists to move to top
    user.history = user.history.filter(h => h.episodeId.toString() !== episodeId);
    user.history.unshift({ animeId, episodeId });
    
    // Limit history to last 50 items
    if (user.history.length > 50) user.history.pop();
    
    await user.save();
    res.json(user.history);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
