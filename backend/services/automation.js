const axios = require('axios');
const Anime = require('../models/Anime');
const Episode = require('../models/Episode');
const scraperUtil = require('../utils/scraper');

const TARGET_URL = 'https://luciferdonghua.in/';

/**
 * automationService
 * Handles fetching, comparing, and inserting episodes from external sources.
 */
const automationService = {
  fetchNewEpisodes: async () => {
    try {
      console.log(`[Automation] Sync started at ${new Date().toLocaleString()}`);
      
      // 1. Scrape latest episodes from target web source
      const scrapedEpisodes = await scraperUtil.scrapeLatestEpisodes(TARGET_URL);
      
      // 2. Fetch latest videos from Dailymotion Channel
      const dailymotionEpisodes = await automationService.fetchDailymotionVideos();
      
      // 3. Get mock episodes for local testing/demo
      const mockEpisodes = await automationService.getMockEpisodes();
      
      // Merge all sources
      const allNewEpisodes = [...scrapedEpisodes, ...dailymotionEpisodes, ...mockEpisodes];
      
      let addedCount = 0;

      for (const ep of allNewEpisodes) {
        // Find the anime by title (case-insensitive)
        const anime = await Anime.findOne({ title: { $regex: new RegExp(`^${ep.animeTitle}$`, 'i') } });
        
        if (!anime) continue;

        const exists = await Episode.findOne({
          animeId: anime._id,
          episodeNumber: ep.episodeNumber
        });

        if (!exists) {
          let finalVideoUrl = ep.videoUrl;
          
          // For scraper sources, extract the actual iframe if needed
          if (ep.source === 'scraper' && !ep.videoUrl.includes('iframe')) {
            finalVideoUrl = await scraperUtil.extractVideoUrl(ep.videoUrl);
          }

          await Episode.create({
            animeId: anime._id,
            episodeNumber: ep.episodeNumber,
            title: ep.title,
            videoUrl: finalVideoUrl,
            thumbnailUrl: ep.thumbnailUrl,
            source: ep.source
          });
          
          console.log(`[Automation] ${ep.source.toUpperCase()} ADDED: ${anime.title} - Episode ${ep.episodeNumber}`);
          addedCount++;
        }
      }

      console.log(`[Automation] Task Completed. Added ${addedCount} new items.`);
    } catch (error) {
      console.error(`[Automation Error] ${error.message}`);
    }
  },

  /**
   * fetchDailymotionVideos
   * Calls Dailymotion API to get latest videos from the user channel
   */
  fetchDailymotionVideos: async () => {
    const userId = process.env.DAILYMOTION_USER || '3d_donghua';
    const fields = 'id,title,url,thumbnail_720_url,created_time';
    const url = `https://api.dailymotion.com/user/${userId}/videos?fields=${fields}&limit=10&sort=recent`;

    try {
      const { data } = await axios.get(url);
      const videos = data.list || [];
      
      return videos.map(video => {
        // Parse Title: "[Anime] Ep [Num]" or "[Anime] Episode [Num]"
        // Regex looks for "Ep" or "Episode" followed by numbers
        const titleMatch = video.title.match(/(.+)\s+(?:Ep|Episode|EP)\s*(\d+)/i);
        
        if (titleMatch) {
          return {
            animeTitle: titleMatch[1].trim(),
            episodeNumber: parseInt(titleMatch[2]),
            title: video.title,
            videoUrl: `<iframe frameborder="0" width="100%" height="100%" src="https://www.dailymotion.com/embed/video/${video.id}" allowfullscreen allow="autoplay"></iframe>`,
            thumbnailUrl: video.thumbnail_720_url,
            source: 'dailymotion'
          };
        }
        return null;
      }).filter(v => v !== null);
    } catch (error) {
      console.error(`[Dailymotion Sync Error] ${error.message}`);
      return [];
    }
  },

  getMockEpisodes: async () => {
    return [
      {
        animeTitle: "Soul Land",
        episodeNumber: 269,
        title: "Spirit World Ascension",
        videoUrl: "https://www.w3schools.com/html/mov_bbb.mp4",
        thumbnailUrl: "https://images.unsplash.com/photo-1578632738981-4330c00ce522",
        source: 'mock'
      }
    ];
  }
};

module.exports = automationService;
