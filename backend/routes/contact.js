const express = require('express');
const axios = require('axios');
const router = express.Router();
const ContactMessage = require('../models/ContactMessage');
const { protect, admin } = require('../middleware/auth');

// @route   POST /api/contact
// @desc    Save contact message to MongoDB and forward via private env email service
// @access  Public
router.post('/', async (req, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim();
    const message = String(req.body?.message || '').trim();

    if (!name || !email || !message || message.length < 10) {
      return res.status(400).json({ message: 'Valid name, email, and message (min 10 chars) are required.' });
    }

    const saved = await ContactMessage.create({ name, email, message });
    let emailed = false;

    // Optional private email forwarding via Web3Forms (key stored ONLY in Vercel Env Vars)
    const accessKey = process.env.WEB3FORMS_ACCESS_KEY;
    if (accessKey) {
      try {
        const resp = await axios.post(
          'https://api.web3forms.com/submit',
          {
            access_key: accessKey,
            subject: `[Anime Iconic Contact] Message from ${name}`,
            from_name: 'Anime Iconic Contact Form',
            name,
            email,
            replyto: email,
            message,
          },
          { timeout: 6000 }
        );
        if (resp.data?.success) {
          emailed = true;
          await ContactMessage.updateOne({ _id: saved._id }, { $set: { emailed: true } });
        }
      } catch (mailErr) {
        console.error('[ContactRoute] Email forward error:', mailErr.message);
      }
    }

    res.status(201).json({
      success: true,
      message: 'Message received successfully.',
      emailed,
    });
  } catch (error) {
    console.error('[ContactRoute] Error:', error.message);
    res.status(500).json({ message: 'Failed to submit message. Please try again.' });
  }
});

// @route   GET /api/contact
// @desc    Get all contact messages (Admin only)
// @access  Private/Admin
router.get('/', protect, admin, async (req, res) => {
  try {
    const messages = await ContactMessage.find({})
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    res.json(messages);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
