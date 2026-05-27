/**
 * animeMetadataService.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Fetches anime metadata (description, genres, rating, cover image) from:
 *   1. AniList GraphQL API  (primary)
 *   2. Wikipedia REST API   (fallback)
 *
 * Called automatically by dailymotionService when a NEW anime is created.
 * Results are cached in MongoDB — existing metadata is never overwritten.
 * ─────────────────────────────────────────────────────────────────────────────
 */

const axios = require('axios');
const Anime = require('../models/Anime');
const { cleanDescription, toTitleCase } = require('../utils/cleanText');

// ── Constants ────────────────────────────────────────────────────────────────
const ANILIST_URL  = 'https://graphql.anilist.co';
const WIKI_URL     = 'https://en.wikipedia.org/api/rest_v1/page/summary';
const FETCH_TIMEOUT = 8000; // ms

// ── AniList GraphQL Query ────────────────────────────────────────────────────
const ANILIST_QUERY = `
query ($search: String) {
  Media(search: $search, type: ANIME) {
    title {
      english
      romaji
      native
    }
    description(asHtml: false)
    genres
    averageScore
    startDate { year }
    status
    coverImage {
      extraLarge
      large
    }
  }
}`;

// ── Title aliases for better AniList search results ──────────────────────────
// Maps your Dailymotion playlist names → AniList search terms
const SEARCH_ALIASES = {
  'battle through the heavens' : 'Battle Through the Heavens',
  'btth'                       : 'Battle Through the Heavens',
  'bthh'                       : 'Battle Through the Heavens',
  'soul land'                  : 'Soul Land',
  'swallowed star'             : 'Swallowed Star',
  'yuan zun'                   : 'Yuan Zun',
  'martial universe'           : 'Martial Universe',
  'the king avatar'            : 'The King\'s Avatar',
  'jade dynasty'               : 'Jade Dynasty',
  'the daily life of the immortal king' : 'The Daily Life of the Immortal King',
};

// ── Primary: AniList API ─────────────────────────────────────────────────────

/**
 * fetchFromAniList
 * ─────────────────
 * Queries the AniList GraphQL API by anime title.
 *
 * @param {string} title  Raw anime title (e.g. "Battle through the heavens")
 * @returns {Promise<object|null>}  Normalised metadata or null on failure
 */
const fetchFromAniList = async (title) => {
  // Resolve alias first
  const searchTerm = SEARCH_ALIASES[title.toLowerCase()] || title;

  try {
    console.log('[MetadataService] Querying AniList for: "' + searchTerm + '"');

    const { data } = await axios.post(
      ANILIST_URL,
      { query: ANILIST_QUERY, variables: { search: searchTerm } },
      {
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        timeout: FETCH_TIMEOUT,
      }
    );

    const media = data?.data?.Media;
    if (!media) {
      console.warn('[MetadataService] AniList: no result for "' + searchTerm + '"');
      return null;
    }

    // Normalise AniList status to our schema enum
    const statusMap = {
      FINISHED  : 'Completed',
      RELEASING : 'Ongoing',
      NOT_YET_RELEASED: 'Upcoming',
    };

    return {
      description : cleanDescription(media.description || '', 150),
      genres      : (media.genres || []).map(toTitleCase).slice(0, 8),
      rating      : media.averageScore ? Math.round(media.averageScore / 10) : 0,
      releaseYear : media.startDate?.year || null,
      poster      : media.coverImage?.extraLarge || media.coverImage?.large || '',
      status      : statusMap[media.status] || 'Ongoing',
      source      : 'anilist',
    };

  } catch (error) {
    const msg = error.response?.data?.errors?.[0]?.message || error.message;
    console.warn('[MetadataService] AniList failed for "' + searchTerm + '": ' + msg);
    return null;
  }
};

// ── Fallback: Wikipedia API ──────────────────────────────────────────────────

/**
 * fetchFromWikipedia
 * ───────────────────
 * Queries the Wikipedia REST summary API by title.
 *
 * @param {string} title
 * @returns {Promise<object|null>}
 */
const fetchFromWikipedia = async (title) => {
  // Wikipedia works better with title-cased queries
  const searchTerm = title.replace(/\b\w/g, (c) => c.toUpperCase());
  const encoded    = encodeURIComponent(searchTerm);

  try {
    console.log('[MetadataService] Querying Wikipedia for: "' + searchTerm + '"');

    const { data } = await axios.get(WIKI_URL + '/' + encoded, {
      timeout: FETCH_TIMEOUT,
      headers: { 'User-Agent': '3DDonghuaBot/1.0 (anime streaming platform)' },
    });

    if (!data?.extract) {
      console.warn('[MetadataService] Wikipedia: no extract for "' + searchTerm + '"');
      return null;
    }

    return {
      description : cleanDescription(data.extract, 150),
      genres      : [],   // Wikipedia doesn't give genre lists
      rating      : 0,
      releaseYear : null,
      poster      : data.thumbnail?.source || '',
      source      : 'wikipedia',
    };

  } catch (error) {
    if (error.response?.status === 404) {
      console.warn('[MetadataService] Wikipedia: page not found for "' + searchTerm + '"');
    } else {
      console.warn('[MetadataService] Wikipedia failed for "' + searchTerm + '": ' + error.message);
    }
    return null;
  }
};

// ── Main Export ──────────────────────────────────────────────────────────────

/**
 * enrichAnimeMetadata
 * ────────────────────
 * Fetches and saves metadata for an Anime document.
 *
 * Flow:
 *  1. Skip if metadata already fetched (metadataFetched === true)
 *  2. Try AniList → if null, try Wikipedia → if null, mark as attempted
 *  3. Only update fields that are empty in the DB (never overwrite manual edits)
 *  4. Set metadataFetched = true to prevent repeated API calls
 *
 * @param {mongoose.Document} anime  The newly created Anime document
 * @returns {Promise<void>}
 */
const enrichAnimeMetadata = async (anime) => {
  try {
    // ── Guard: skip if already fetched ───────────────────────────────────────
    if (anime.metadataFetched) {
      return;
    }

    console.log('\n[MetadataService] Enriching metadata for: "' + anime.title + '"');

    // ── Fetch: AniList first, Wikipedia as fallback ───────────────────────────
    let meta = await fetchFromAniList(anime.title);

    if (!meta) {
      meta = await fetchFromWikipedia(anime.title);
    }

    if (!meta) {
      console.warn('[MetadataService] No metadata found for "' + anime.title + '" — storing minimal data.');
      await Anime.findByIdAndUpdate(anime._id, { metadataFetched: true });
      return;
    }

    // ── Build update: only fill fields that are currently empty ───────────────
    const update = { metadataFetched: true, metadataSource: meta.source };

    if (!anime.description && meta.description) {
      update.description = meta.description;
    }
    if ((!anime.genres || anime.genres.length === 0) && meta.genres.length > 0) {
      update.genres = meta.genres;
    }
    if ((!anime.rating || anime.rating === 0) && meta.rating > 0) {
      update.rating = meta.rating;
    }
    if (!anime.releaseYear && meta.releaseYear) {
      update.releaseYear = meta.releaseYear;
    }
    // Only use API poster if no poster at all (Dailymotion thumbnail takes priority)
    if (!anime.poster && meta.poster) {
      update.poster = meta.poster;
      update.banner = meta.poster;
    }
    // Update status only if currently at default 'Ongoing'
    if (anime.status === 'Ongoing' && meta.status && meta.status !== 'Ongoing') {
      update.status = meta.status;
    }

    await Anime.findByIdAndUpdate(anime._id, update);

    console.log(
      '[MetadataService] Saved metadata for "' + anime.title + '" from ' + meta.source +
      ' | genres: [' + (update.genres || []).join(', ') + ']' +
      ' | rating: ' + (update.rating || '—') +
      ' | year: ' + (update.releaseYear || '—')
    );

  } catch (error) {
    // Never crash the sync process because of a metadata failure
    console.error('[MetadataService] Error enriching "' + anime.title + '": ' + error.message);
    // Mark as fetched anyway to prevent infinite retry loops
    try {
      await Anime.findByIdAndUpdate(anime._id, { metadataFetched: true });
    } catch (_) {}
  }
};

module.exports = { enrichAnimeMetadata, fetchFromAniList, fetchFromWikipedia };
