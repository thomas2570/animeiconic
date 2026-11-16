/**
 * Anime.js — Mongoose Model
 * ─────────────────────────────────────────────────────────────────────────────
 * Represents a single anime series stored in MongoDB.
 * Auto-synced entries are created by dailymotionService when a new series
 * is detected from the Dailymotion channel.
 * ─────────────────────────────────────────────────────────────────────────────
 */

const mongoose = require('mongoose');

const animeSchema = new mongoose.Schema(
  {
    /** Display title — must be unique (case-insensitive) */
    title: {
      type    : String,
      required: [true, 'Anime title is required'],
      trim    : true,
      unique  : true,
    },

    /** URL-safe identifier used in frontend routes */
    slug: {
      type    : String,
      required: [true, 'Slug is required'],
      unique  : true,
      lowercase: true,
      trim    : true,
    },

    /** Optional synopsis / description */
    description: {
      type   : String,
      default: '',
    },

    /** Poster image URL (auto-backfilled from first episode thumbnail) */
    poster: {
      type   : String,
      default: '',
    },

    /** Banner/hero image URL */
    banner: {
      type   : String,
      default: '',
    },

    /** Genre tags, e.g. ["Action", "Fantasy"] */
    genres: {
      type   : [String],
      default: [],
    },

    /** Airing status */
    status: {
      type   : String,
      enum   : ['Ongoing', 'Completed', 'Upcoming'],
      default: 'Ongoing',
    },

    /** Year the series started airing */
    releaseYear: {
      type: Number,
    },

    /** Aggregate rating (0–10) */
    rating: {
      type   : Number,
      default: 0,
      min    : 0,
      max    : 10,
    },

    /** Total view count across all episodes */
    views: {
      type   : Number,
      default: 0,
    },

    /**
     * Whether automatic metadata has been fetched for this anime.
     * Set to true after enrichAnimeMetadata() runs (even if nothing was found).
     * Prevents repeated unnecessary API calls on every sync cycle.
     */
    metadataFetched: {
      type   : Boolean,
      default: false,
    },

    /**
     * Where the metadata (description, genres, rating) came from.
     * Values: 'anilist' | 'wikipedia' | 'manual' | null
     */
    metadataSource: {
      type   : String,
      default: null,
    },

    /**
     * Voice actors / related stars with profile pictures.
     * Imported from donghuafun.com (hotlinked from MyAnimeList's CDN).
     *   [{ name: 'Liu, Yuxuan', image: 'https://cdn.myanimelist.net/...' }]
     */
    actors: {
      type   : [
        {
          name : { type: String, default: '' },
          image: { type: String, default: '' },
        },
      ],
      default: [],
    },

    /**
     * Numeric ID of this anime on donghuafun.com
     * Stored so re-scrape scripts can look up servers without title matching.
     */
    donghuafunId: {
      type   : Number,
      default: null,
    },

    /**
     * Slug of this anime on donghuaworld.com (e.g. "swallowed-star")
     * Stored so we know which shows exist on BOTH sites (common content)
     * and can prune shows present on only one site.
     */
    donghuaworldId: {
      type   : String,
      default: null,
    },
  },
  {
    timestamps: true,          // createdAt, updatedAt
    toJSON    : { virtuals: true },
    toObject  : { virtuals: true },
  }
);

// ── Virtual: episode count (populated when queried with populate) ─────────────
animeSchema.virtual('episodeCount', {
  ref         : 'Episode',
  localField  : '_id',
  foreignField: 'animeId',
  count       : true,
});

// ── Index: text search support ────────────────────────────────────────────────
animeSchema.index({ title: 'text' });

module.exports = mongoose.model('Anime', animeSchema);
