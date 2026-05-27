const express = require('express');
const router = express.Router();
const upload = require('../middleware/upload');
const { protect, admin } = require('../middleware/auth');

/**
 * @route   POST /api/upload
 * @desc    Upload an image
 * @access  Private (Logged-in Users)
 */
router.post('/', protect, upload.single('image'), (req, res) => {
  try {
    console.log("[Upload] Request received");
    if (!req.file) {
      console.log("[Upload] No file found in request");
      return res.status(400).json({ message: 'No file uploaded' });
    }

    console.log("[Upload] File saved to:", req.file.path);
    const fileUrl = `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;
    console.log("[Upload] Generated URL:", fileUrl);
    
    res.json({
      message: 'File uploaded successfully',
      url: fileUrl
    });
  } catch (error) {
    console.error("[Upload Error]", error.message);
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
