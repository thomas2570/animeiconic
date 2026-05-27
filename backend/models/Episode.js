/**
 * Episode.js — Mongoose Model
 * ─────────────────────────────────────────────────────────────────────────────
 * Represents a single episode linked to an Anime document.
 * Episodes auto-synced from Dailymotion carry source: 'dailymotion'.
 * ─────────────────────────────────────────────────────────────────────────────
 */

const mongoose = require('mongoose');

const episodeSchema = new mongoose.Schema(
  {
    /** Parent anime reference */
    animeId: {
      type    : mongoose.Schema.Types.ObjectId,
      ref     : 'Anime',
      required: [true, 'animeId is required'],
      index   : true,
    },

    /** Sequential episode number within this anime */
    episodeNumber: {
      type    : Number,
      required: [true, 'episodeNumber is required'],
      min     : [1, 'Episode number must be ≥ 1'],
    },

    /** Full original title from Dailymotion, e.g. "Soul Land Episode 12" */
    title: {
      type    : String,
      required: [true, 'Episode title is required'],
      trim    : true,
    },

    /**
     * Dailymotion video ID (e.g. "x8tqgf2").
     * Used to construct the embed URL:
     *   https://www.dailymotion.com/embed/video/<videoId>
     */
    videoId: {
      type    : String,
      required: [true, 'videoId is required'],
      unique  : true,      // primary duplicate guard
      trim    : true,
    },

    /** Thumbnail image URL for display in listings */
    thumbnail: {
      type   : String,
      default: '',
    },

    /** Short description / episode summary */
    description: {
      type   : String,
      default: '',
      trim   : true,
    },

    /** Where this episode record came from */
    source: {
      type   : String,
      enum   : ['manual', 'dailymotion', 'scraper'],
      default: 'dailymotion',
    },

    /** Video duration formatted as MM:SS (optional; populate manually if needed) */
    duration: {
      type   : String,
      default: '',
    },

    /** Per-episode view counter */
    views: {
      type   : Number,
      default: 0,
    },
  },
  {
    timestamps: true,   // createdAt, updatedAt
  }
);

// ── Compound unique index: one episode number per anime ───────────────────────
episodeSchema.index({ animeId: 1, episodeNumber: 1 }, { unique: true });

// ── Virtual: Dailymotion embed URL ───────────────────────────────────────────
episodeSchema.virtual('embedUrl').get(function () {
  return this.videoId
    ? `https://www.dailymotion.com/embed/video/${this.videoId}`
    : null;
});

episodeSchema.set('toJSON',   { virtuals: true });
episodeSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Episode', episodeSchema);
