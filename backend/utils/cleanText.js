/**
 * cleanText.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Utilities for sanitising text fetched from external APIs (AniList, Wikipedia).
 * ─────────────────────────────────────────────────────────────────────────────
 */

/**
 * stripHtml
 * Remove all HTML tags from a string.
 *
 * AniList descriptions often contain <br>, <i>, <b>, <em> etc.
 * @param {string} text
 * @returns {string}
 */
const stripHtml = (text) => {
  if (!text || typeof text !== 'string') return '';
  return text
    .replace(/<br\s*\/?>/gi, ' ')       // <br> → space
    .replace(/<\/p>/gi, ' ')            // </p> → space
    .replace(/<[^>]+>/g, '')            // strip all other tags
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s{2,}/g, ' ')            // collapse multiple spaces
    .trim();
};

/**
 * limitWords
 * Truncate text to a maximum word count, appending "..." if truncated.
 *
 * @param {string} text
 * @param {number} [maxWords=150]
 * @returns {string}
 */
const limitWords = (text, maxWords = 150) => {
  if (!text) return '';
  const words = text.split(/\s+/);
  if (words.length <= maxWords) return text;
  return words.slice(0, maxWords).join(' ') + '...';
};

/**
 * cleanDescription
 * Full pipeline: strip HTML → normalise whitespace → limit words.
 *
 * @param {string} raw
 * @param {number} [maxWords=150]
 * @returns {string}
 */
const cleanDescription = (raw, maxWords = 150) => {
  return limitWords(stripHtml(raw), maxWords);
};

/**
 * toTitleCase
 * Capitalise the first letter of every word.
 * Used to normalise genre strings from AniList.
 *
 * @param {string} str
 * @returns {string}
 */
const toTitleCase = (str) => {
  if (!str) return '';
  return str.replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
};

module.exports = { stripHtml, limitWords, cleanDescription, toTitleCase };
