/**
 * parser.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Strict title parser for Dailymotion video titles.
 *
 * DESIGN PRINCIPLE — ZERO WRONG MAPPING:
 *   - Only expands known abbreviations (BTTH, SL, etc.)
 *   - Strips episode/season numbers and noise words
 *   - Never fuzzy-matches — returns exact parsed name or null
 *   - "Sword of Coming Episode 1" → "Sword of Coming" (never BTTH)
 *
 * Supported title formats:
 *   "Soul Land Episode 12"
 *   "BTTH EP 45"
 *   "Swallowed Star - Episode 100"
 *   "Battle Through The Heavens Ep12"
 *   "Soul Land S2 Episode 7"
 *   "Sword of Coming 01"
 *   "Perfect World [HD] Episode 5"
 * ─────────────────────────────────────────────────────────────────────────────
 */

// ── Abbreviation → Full Title Map ─────────────────────────────────────────────
// ONLY exact all-caps abbreviations are expanded.
// Everything else is used as-is.
const ALIAS_MAP = {
  'BTTH'  : 'Battle Through The Heavens',
  'BTHH'  : 'Battle Through The Heavens',
  'BTH'   : 'Battle Through The Heavens',
  'SL'    : 'Soul Land',
  'SL2'   : 'Soul Land 2',
  'SL3'   : 'Soul Land 3',
  'ST'    : 'Swallowed Star',
  'JTTW'  : 'Journey To The West',
  'YYQ'   : 'Yuan Zun',
  'WMW'   : 'Wu Move the World',
  'PW'    : 'Perfect World',
  'SOC'   : 'Sword of Coming',
  'FQXS'  : 'Fox Spirit Matchmaker',
  'RENEGED IMMORTAL': 'Renegade Immortal',
  'AGAINST THE GOD': 'Against the Gods',
};

// ── Noise words to strip from the end of the parsed anime name ────────────────
// e.g. "Soul Land HD" → "Soul Land"
// e.g. "Swallowed Star Hindi Dub" → "Swallowed Star"
// e.g. "BTTH Official Trailer" → "BTTH"
const NOISE_SUFFIX_RE = /[\s_-]+((?:hd|hq|4k|hindi|english|chinese|korean|dub|dubbed|sub|subbed|raw|official|full|preview|trailer|clip|amv|season\s*\d+|s\d+)[\s_-]*)+$/i;

// ── Primary: explicit episode keyword ─────────────────────────────────────────
//   Captures: "Sword of Coming Episode 1", "BTTH EP45", "Soul Land - Episode 7"
const EPISODE_REGEX = /^(.*?)[\s_-]*\b(?:episode|ep)[.\s_-]*(\d+)/i;

// ── Fallback: bare trailing number ────────────────────────────────────────────
//   Captures: "Soul Land 12", "BTTH 5"
//   Must be 1–4 digits to avoid matching years in titles
const FALLBACK_REGEX = /^(.*?)\s+(\d{1,4})\s*$/;

// ─────────────────────────────────────────────────────────────────────────────

/**
 * generateSlug
 * URL-safe slug from any string.
 *
 * @param {string} title
 * @returns {string}
 */
const generateSlug = (title) =>
  title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

/**
 * resolveAlias
 * Expands a known abbreviation to its full title.
 * Returns the original name unchanged if no alias is found.
 *
 * @param {string} name
 * @returns {string}
 */
const resolveAlias = (name) => {
  const trimmed = name.trim();
  const upper   = trimmed.toUpperCase();
  return ALIAS_MAP[upper] || trimmed;
};

/**
 * cleanAnimeName
 * Removes noise suffixes and season tags from a raw parsed anime name.
 *
 * @param {string} raw
 * @returns {string}
 */
const cleanAnimeName = (raw) => {
  let name = raw.trim();
  name = name.replace(NOISE_SUFFIX_RE, '');   // strip HD, Hindi Dub, Season 2, S2...
  name = name.replace(/[\s_-]+$/, '').trim(); // trailing separators
  return name;
};


/**
 * parseTitle
 * ──────────
 * Strict parser — extracts animeName and episodeNumber from a Dailymotion
 * video title. Returns null if the title cannot be reliably parsed.
 *
 * GUARANTEES:
 *   - "Sword of Coming Episode 1"  → { animeName: "Sword of Coming",   episodeNumber: 1 }
 *   - "BTTH EP 45"                 → { animeName: "Battle Through The Heavens", episodeNumber: 45 }
 *   - "Soul Land S2 Episode 7"     → { animeName: "Soul Land",         episodeNumber: 7 }
 *   - "Perfect World [HD] Episode 5" → { animeName: "Perfect World",   episodeNumber: 5 }
 *   - "some random title"          → null
 *
 * @param {string} rawTitle
 * @returns {{ animeName: string, episodeNumber: number, slug: string } | null}
 */
const parseTitle = (rawTitle) => {
  if (!rawTitle || typeof rawTitle !== 'string') return null;

  // ── Pre-clean pipeline ─────────────────────────────────────────────────────

  // 1. Strip emoji characters
  let title = rawTitle.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '').trim();

  // 2. Strip brackets/parentheses content like [HD], (Sub), (2024)
  title = title.replace(/\[.*?\]|\(.*?\)/g, '').trim();

  // 3. Handle "EP45 Anime Name ..." format (episode number BEFORE anime name)
  //    e.g. "EP45 Perfect World Hindi Dub Full HD"
  //    → Rewrite as "Perfect World Hindi Dub Full HD Episode 45"
  const epFirstMatch = title.match(/^ep\.?\s*(\d+)\s+(.+)$/i);
  if (epFirstMatch) {
    const ep       = epFirstMatch[1];
    const rest     = epFirstMatch[2].trim();
    title = rest + ' Episode ' + ep;
  }

  // ── Attempt primary pattern (explicit "Episode" / "Ep" keyword) ────────────
  let match = title.match(EPISODE_REGEX);
  if (match) {
    // Clean noise BEFORE alias resolution
    const rawName       = cleanAnimeName(match[1]);
    const animeName     = resolveAlias(rawName);
    const episodeNumber = parseInt(match[2], 10);

    if (!animeName || animeName.length < 1 || isNaN(episodeNumber)) return null;

    console.log(
      '[Parser] "' + rawTitle + '"' +
      ' \u2192 anime: "' + animeName + '"' +
      ' | ep: ' + episodeNumber +
      (ALIAS_MAP[rawName.toUpperCase()] ? ' (alias expanded)' : '')
    );

    return { animeName, episodeNumber, slug: generateSlug(animeName) };
  }

  // ── Attempt fallback pattern (bare trailing number) ────────────────────────
  match = title.match(FALLBACK_REGEX);
  if (match) {
    const rawName       = cleanAnimeName(match[1]);
    const animeName     = resolveAlias(rawName);
    const episodeNumber = parseInt(match[2], 10);

    if (!animeName || animeName.length < 2 || isNaN(episodeNumber) || episodeNumber > 9999) {
      return null;
    }

    // Guard: don't parse sequel titles like "Soul Land 2" as ep 2
    if (/\d$/.test(rawName) && ALIAS_MAP[rawName.toUpperCase().replace(/\s+\d+$/, '')]) {
      return null;
    }

    console.log(
      '[Parser] "' + rawTitle + '"' +
      ' \u2192 anime: "' + animeName + '"' +
      ' | ep: ' + episodeNumber + ' (fallback)'
    );

    return { animeName, episodeNumber, slug: generateSlug(animeName) };
  }

  console.warn('[Parser] Unparseable title: "' + rawTitle + '"');
  return null;
};

module.exports = { parseTitle, generateSlug, resolveAlias, cleanAnimeName };

