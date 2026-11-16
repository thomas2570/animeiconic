/**
 * trendingService.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Fetches actual trending data (Weekly, Monthly, All-time) from Donghuafun's
 * rankings page (https://donghuafun.com/index.php/label/rank.html).
 * Implements a memory cache to avoid spamming the source site.
 * ─────────────────────────────────────────────────────────────────────────────
 */

const axios = require('axios');
const cheerio = require('cheerio');
const Anime = require('../models/Anime');

const RANK_URL = 'https://donghuafun.com/index.php/label/rank.html';
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

let trendingCache = {
  data: null,
  timestamp: 0,
};

// Cache duration: 6 hours
const CACHE_DURATION_MS = 6 * 60 * 60 * 1000;

/**
 * Parses a specific rank box by its header text (e.g. "Weekly", "Monthly", "All")
 * and extracts the top 10 titles.
 */
const extractTitles = ($, headerText) => {
  const titles = [];
  $('.vod-sum-head').each((i, el) => {
    const headTxt = $(el).find('.head-txt').text().trim();
    if (headTxt === headerText) {
      // The sibling div contains the ranking links
      const listDiv = $(el).next('div');
      listDiv.find('a.vod-rank-vod').each((j, linkEl) => {
        const title = $(linkEl).find('.vod-rank-title').text().trim();
        if (title) titles.push(title);
      });
    }
  });
  // Limit to top 10 to match the sidebar design size roughly
  return titles.slice(0, 10);
};

/**
 * Maps an array of titles to their actual DB objects in the correct order.
 */
const mapToLocalAnime = async (titles) => {
  if (!titles || titles.length === 0) return [];

  // Use case-insensitive search for all titles
  const regexTitles = titles.map(t => new RegExp('^' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i'));
  
  const animeDocs = await Anime.find({ title: { $in: regexTitles } })
    .select('_id title slug poster rating')
    .lean();

  const animeMap = new Map();
  animeDocs.forEach(a => {
    animeMap.set(a.title.toLowerCase(), a);
  });

  const orderedList = [];
  titles.forEach(t => {
    const doc = animeMap.get(t.toLowerCase());
    if (doc) {
      orderedList.push(doc);
    }
  });

  return orderedList;
};

/**
 * Fetches trending data from donghuafun and returns it formatted for the frontend.
 */
const getTrendingData = async () => {
  const now = Date.now();
  
  // Return cached data if valid
  if (trendingCache.data && (now - trendingCache.timestamp < CACHE_DURATION_MS)) {
    return trendingCache.data;
  }

  try {
    const res = await axios.get(RANK_URL, {
      headers: { 'User-Agent': USER_AGENT },
      timeout: 15000,
    });

    const $ = cheerio.load(res.data);

    const weeklyTitles = extractTitles($, 'Weekly');
    const monthlyTitles = extractTitles($, 'Monthly');
    const allTitles = extractTitles($, 'All');

    const [weekly, monthly, all] = await Promise.all([
      mapToLocalAnime(weeklyTitles),
      mapToLocalAnime(monthlyTitles),
      mapToLocalAnime(allTitles),
    ]);

    const result = {
      weekly,
      monthly,
      all,
    };

    // Update cache
    trendingCache = {
      data: result,
      timestamp: now,
    };

    return result;
  } catch (error) {
    console.error('[TrendingService] Failed to fetch rankings:', error.message);
    // If request fails but we have stale cache, return it rather than crashing
    if (trendingCache.data) {
      return trendingCache.data;
    }
    // Otherwise return empty arrays
    return { weekly: [], monthly: [], all: [] };
  }
};

module.exports = {
  getTrendingData,
};
