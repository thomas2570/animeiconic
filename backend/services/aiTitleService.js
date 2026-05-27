/**
 * aiTitleService.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Hybrid AI + Regex title normalisation for Dailymotion video titles.
 *
 * STRATEGY (in order):
 *   1. Regex parser  — handles clean, well-formatted titles instantly
 *   2. AI (Gemini)   — handles messy titles: emojis, Hindi Dub, reordered words
 *   3. Cache          — AI results stored in memory + DB to avoid repeat calls
 *   4. Fallback       — if both fail, return null (video is skipped gracefully)
 *
 * REQUIRES in .env:
 *   GEMINI_API_KEY=your_key_from_aistudio.google.com  (FREE, no credit card)
 *
 * If GEMINI_API_KEY is not set, the service falls back to regex-only mode.
 * ─────────────────────────────────────────────────────────────────────────────
 */

const { parseTitle, generateSlug } = require('../utils/parser');

// ── Gemini setup (lazy-loaded so service works without the key) ───────────────
let _geminiModel = null;

const getGeminiModel = () => {
  if (_geminiModel) return _geminiModel;

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  try {
    const { GoogleGenerativeAI } = require('@google/generative-ai');
    const genAI = new GoogleGenerativeAI(apiKey);
    _geminiModel = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
    console.log('[AITitleService] Gemini model loaded (gemini-2.5-flash)');
    return _geminiModel;
  } catch (e) {
    console.warn('[AITitleService] Failed to load Gemini:', e.message);
    return null;
  }
};

// ── In-memory cache: rawTitle → ParsedResult ─────────────────────────────────
// Prevents calling AI twice for the same title within a session.
const _cache = new Map();

// ── Known Chinese Donghua titles for AI context ───────────────────────────────
// The AI uses this list to anchor its normalisation.
const KNOWN_TITLES = [
  'Battle Through The Heavens', 'Soul Land', 'Swallowed Star',
  'Perfect World', 'Sword of Coming', 'Yuan Zun', 'Wu Move the World',
  'Martial Universe', 'The King Avatar', 'Jade Dynasty',
  'The Daily Life of the Immortal King', 'Fox Spirit Matchmaker',
  'Tales of Demons and Gods', 'Stellar Transformation',
  'Ancient Strengthening Technique', 'Chaotic Sword God',
  'Against the Gods', 'Coiling Dragon', 'Renegade Immortal',
].join(', ');

// ── AI Prompt ─────────────────────────────────────────────────────────────────
const buildPrompt = (rawTitle) => `
You are a Chinese anime (Donghua) title parser. Your job is to extract the anime name and episode number from a messy video title.

Known Donghua titles for reference: ${KNOWN_TITLES}

Rules:
1. Return ONLY valid JSON, no markdown, no explanation.
2. "animeName" must be the clean English anime title only (no episode numbers, no season, no "HD", "Hindi Dub", "Eng Sub", emojis, or quality tags).
3. "episodeNumber" must be a number. If unclear, use null.
4. "seasonNumber" must be a number. If it's Season 1 or unclear, use 1.
5. If you cannot determine the anime name at all, return {"animeName": null, "episodeNumber": null, "seasonNumber": 1}.
6. If the title references a known Donghua (even abbreviated), use the full official name.

Examples:
Input: "🔥 EP45 Perfect World Hindi Dub Full HD"
Output: {"animeName": "Perfect World", "episodeNumber": 45, "seasonNumber": 1}

Input: "BTTH ep 12 eng sub 1080p"
Output: {"animeName": "Battle Through The Heavens", "episodeNumber": 12, "seasonNumber": 1}

Input: "Swallowed Star S2 EP08"
Output: {"animeName": "Swallowed Star", "episodeNumber": 8, "seasonNumber": 2}

Input: "Soul land episode 01"
Output: {"animeName": "Soul Land", "episodeNumber": 1, "seasonNumber": 1}

Input: "${rawTitle.replace(/"/g, '\\"')}"
Output:`.trim();

// ─────────────────────────────────────────────────────────────────────────────

/**
 * callGemini
 * ──────────
 * Sends the title to Gemini and parses the JSON response.
 * Returns null on any failure.
 *
 * @param {string} rawTitle
 * @returns {Promise<{animeName:string, episodeNumber:number, seasonNumber:number}|null>}
 */
const callGemini = async (rawTitle) => {
  const model = getGeminiModel();
  if (!model) return null;

  try {
    const prompt   = buildPrompt(rawTitle);
    const result   = await model.generateContent(prompt);
    const text     = result.response.text().trim();

    // Strip markdown code fences if Gemini wraps JSON in ```json ... ```
    const cleaned  = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
    const parsed   = JSON.parse(cleaned);

    if (!parsed.animeName) return null;

    return {
      animeName    : String(parsed.animeName).trim(),
      episodeNumber: parsed.episodeNumber ? parseInt(parsed.episodeNumber, 10) : null,
      seasonNumber : parsed.seasonNumber  ? parseInt(parsed.seasonNumber,  10) : 1,
    };

  } catch (error) {
    console.warn('[AITitleService] Gemini call failed for "' + rawTitle + '": ' + error.message);
    return null;
  }
};

// ─────────────────────────────────────────────────────────────────────────────

/**
 * normaliseTitle
 * ──────────────
 * Main export. Hybrid pipeline:
 *   1. Check memory cache
 *   2. Run regex parser
 *   3. If regex fails → call Gemini AI
 *   4. Cache and return result
 *
 * @param {string} rawTitle   Raw Dailymotion video title
 * @returns {Promise<{
 *   animeName: string,
 *   episodeNumber: number|null,
 *   seasonNumber: number,
 *   slug: string,
 *   source: 'regex'|'ai'|'ai-fallback'
 * } | null>}
 */
const normaliseTitle = async (rawTitle) => {
  if (!rawTitle || typeof rawTitle !== 'string') return null;

  const cacheKey = rawTitle.toLowerCase().trim();

  // ── 1. Memory cache hit ─────────────────────────────────────────────────────
  if (_cache.has(cacheKey)) {
    const cached = _cache.get(cacheKey);
    console.log('[AITitleService] Cache hit: "' + rawTitle + '" -> "' + cached?.animeName + '"');
    return cached;
  }

  // ── 2. Regex parser ─────────────────────────────────────────────────────────
  const regexResult = parseTitle(rawTitle);
  if (regexResult) {
    const result = {
      animeName    : regexResult.animeName,
      episodeNumber: regexResult.episodeNumber,
      seasonNumber : 1,
      slug         : regexResult.slug,
      source       : 'regex',
    };
    _cache.set(cacheKey, result);
    return result;
  }

  // ── 3. AI fallback (Gemini) ─────────────────────────────────────────────────
  if (!process.env.GEMINI_API_KEY) {
    console.warn('[AITitleService] Regex failed and GEMINI_API_KEY not set. Skipping: "' + rawTitle + '"');
    _cache.set(cacheKey, null);
    return null;
  }

  console.log('[AITitleService] Regex failed — calling Gemini for: "' + rawTitle + '"');
  const aiResult = await callGemini(rawTitle);

  if (!aiResult || !aiResult.animeName) {
    console.warn('[AITitleService] AI also failed for: "' + rawTitle + '"');
    _cache.set(cacheKey, null);
    return null;
  }

  const result = {
    animeName    : aiResult.animeName,
    episodeNumber: aiResult.episodeNumber,
    seasonNumber : aiResult.seasonNumber || 1,
    slug         : generateSlug(aiResult.animeName),
    source       : 'ai',
  };

  console.log(
    '[AITitleService] AI result for "' + rawTitle + '":' +
    ' anime="' + result.animeName + '"' +
    ' ep=' + result.episodeNumber +
    ' season=' + result.seasonNumber
  );

  _cache.set(cacheKey, result);
  return result;
};

/**
 * clearCache
 * Clears the in-memory cache (useful for testing).
 */
const clearCache = () => _cache.clear();

/**
 * getCacheStats
 * Returns cache size for monitoring.
 */
const getCacheStats = () => ({ size: _cache.size, keys: Array.from(_cache.keys()) });

module.exports = { normaliseTitle, clearCache, getCacheStats };
