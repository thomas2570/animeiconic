const axios = require('axios');
const cheerio = require('cheerio');

/**
 * scraperUtil
 * Modular utility to scrape Donghua sites.
 */
const scraperUtil = {
  /**
   * scrapeLatestEpisodes
   * Scrapes a target URL for the latest episode releases.
   * @param {string} url - The URL to scrape.
   */
  scrapeLatestEpisodes: async (url) => {
    try {
      console.log(`[Scraper] Starting scrape on: ${url}`);
      const { data } = await axios.get(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }
      });
      
      const $ = cheerio.cheerio ? cheerio : cheerio.load(data); // Handle different cheerio versions
      const episodes = [];

      // This logic is based on common Donghua site structures (e.g., luciferdonghua.in)
      // Usually episodes are in a grid or list with specific classes
      $('.post-item, .episode-item, .hentry').each((i, el) => {
        const titleText = $(el).find('.entry-title, .title, h2').text().trim();
        const link = $(el).find('a').attr('href');
        const poster = $(el).find('img').attr('src');
        
        // Extract Anime Title and Episode Number from string like "Soul Land Episode 268"
        const match = titleText.match(/(.+)\s+Episode\s+(\d+)/i);
        
        if (match) {
          episodes.push({
            animeTitle: match[1].trim(),
            episodeNumber: parseInt(match[2]),
            title: titleText,
            videoUrl: link, // Initially the detail page link, scraper follow-up would get the iframe
            thumbnailUrl: poster,
            source: 'scraper'
          });
        }
      });

      return episodes;
    } catch (error) {
      console.error(`[Scraper Error] Failed to scrape ${url}: ${error.message}`);
      return [];
    }
  },

  /**
   * extractVideoUrl
   * Navigates to an episode detail page to find the iframe/video source.
   */
  extractVideoUrl: async (episodePageUrl) => {
    try {
      const { data } = await axios.get(episodePageUrl);
      const $ = cheerio.load(data);
      
      // Look for iframes or video tags
      const iframeSrc = $('iframe').attr('src');
      const videoSrc = $('video source').attr('src') || $('video').attr('src');
      
      return iframeSrc || videoSrc || episodePageUrl;
    } catch (error) {
      return episodePageUrl;
    }
  }
};

module.exports = scraperUtil;
