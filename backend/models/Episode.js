/**
 * Episode.js — Mongoose Model
 * ─────────────────────────────────────────────────────────────────────────────
 * Represents a single episode linked to an Anime document.
 * Episodes auto-synced from Dailymotion carry source: 'dailymotion'.
 * ─────────────────────────────────────────────────────────────────────────────
 */

const mongoose = require('mongoose');

// Embedded subdocument for a single video source (server) on an episode.
// `_id: false` keeps each entry content-addressed so $addToSet can dedupe.
const sourceSchema = new mongoose.Schema(
  {
    label  : { type: String, default: '' },
    type   : { type: String, enum: ['dailymotion', 'iframe', 'video'], default: 'dailymotion' },
    videoId: { type: String, default: '' },
  },
  { _id: false }
);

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

    /**
     * Multiple video sources ("servers") for this episode — the same pattern
     * used by sites like luciferdonghua (Dailymotion + Rumble tabs per episode).
     *
     * Each entry:
     *   { label: 'Dailymotion', type: 'dailymotion', videoId: 'x8abc' }
     *   { label: 'Rumble',      type: 'iframe',      videoId: 'https://rumble.com/embed/...' }
     *   { label: 'Direct',      type: 'video',       videoId: 'https://cdn.example.com/ep.mp4' }
     *
     * The first entry is the default player; legacy `videoId` remains as the
     * primary source for backward compatibility.
     *
     * `_id: false` on the subschema is important: without it every embedded doc
     * gets a unique `_id`, which defeats $addToSet deduplication in the sync
     * (each sync run would append another copy of the same source).
     */
    sources: {
      type   : [sourceSchema],
      default: [],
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
    ? `https://geo.dailymotion.com/player/x1l1ry.html?video=${this.videoId}`
    : null;
});

episodeSchema.set('toJSON',   { virtuals: true });
episodeSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Episode', episodeSchema);
