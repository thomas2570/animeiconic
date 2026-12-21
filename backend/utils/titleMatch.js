/**
 * titleMatch.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Shared fuzzy anime-title matching used by BOTH import services
 * (donghuafunService + donghuaworldService) so the same show — even when the
 * two sites name it differently — resolves to the SAME Anime document.
 *
 * The two sites routinely disagree on titles:
 *   - "Shadow Star Season 4"        (site A)
 *   - "Shadow Star 4"               (site B)
 *   - "Swallowed Star"              (site A, all seasons merged)
 *   - "Swallowed Star – Warrior of the Galaxy"  (site B, season 4 only)
 *
 * Strategy (scored, best-wins):
 *   1. Exact normalised-key equality   (punctuation/whitespace/case ignored) — 100
 *   2. Season-normalised equality      ("Season 4" / "S4" / trailing "4" → "") — 60
 *   3. Subtitle-normalised equality    (everything after – / — / : / | dropped) — 40
 *   4. Season-number agreement adds a bonus; a conflicting season number
 *      subtracts (so "BTTH Season 2" never binds to "BTTH Season 5").
 *   5. Episode-number overlap adds a bonus and is the tie-breaker between
 *      similarly-named season records.
 *
 * A match REQUIRES a name-level similarity (tier 1–3). Episode overlap alone
 * can never merge two unrelated shows that happen to share episode numbers.
 * ─────────────────────────────────────────────────────────────────────────────
 */

/** Lowercase, keep alphanumerics only, collapse whitespace */
const normalizeTitle = (title) =>
  String(title || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Season-stripped key.
 *   "Shadow Star Season 4" → "shadow star"
 *   "Shadow Star 4"        → "shadow star"
 *   "Battle Through the Heavens Season 5" → "battle through the heavens"
 *   "Against the Gods 3D"  → "against the gods"
 */
const seasonKey = (title) => {
  let k = normalizeTitle(title)
    .replace(/\b3d\b/g, ' ')
    .replace(/\bseason\s*\d+\b/g, ' ')
    .replace(/\bs\s*\d+\b/g, ' ')
    .replace(/\bseason\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  // Drop a trailing standalone season number: "shadow star 4" → "shadow star"
  k = k.replace(/\s+\d+$/, '');
  return k;
};

/**
 * Subtitle-stripped key — everything before the first dash/colon/pipe or
 * parenthetical (the two sites' favourite subtitle formats):
 *   "Swallowed Star – Warrior of the Galaxy" → "swallowed star"
 *   "Renegade Immortal (Xian Ni)"           → "renegade immortal"
 */
const subtitleKey = (title) =>
  normalizeTitle(String(title || '').split(/[–—:|(（]/)[0])
    .replace(/\b3d\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Extract the season number from a title, e.g. "Season 4" → 4, "Star 4" → 4 */
const seasonNumber = (title) => {
  const t = String(title || '');
  const m = t.match(/\bseason\s*(\d+)\b/i) || t.match(/\bs\s*(\d+)\b/i) || t.match(/(\d+)\s*$/);
  return m ? parseInt(m[1], 10) : null;
};

/**
 * Score how well a candidate anime matches the incoming title + episode set.
 * Returns { score, nameScore, overlap } — higher = better.
 */
const scoreMatch = (candidateTitle, dwTitle, candidateEps, dwEps) => {
  const n1 = normalizeTitle(candidateTitle);
  const n2 = normalizeTitle(dwTitle);
  const c1 = n1.replace(/\s+/g, '');
  const c2 = n2.replace(/\s+/g, '');
  const s1 = seasonKey(candidateTitle);
  const s2 = seasonKey(dwTitle);
  const u1 = subtitleKey(candidateTitle);
  const u2 = subtitleKey(dwTitle);

  let nameScore = 0;
  if (n1 === n2) nameScore = 100;                          // exact name
  else if (c1 === c2 && c1.length >= 4) nameScore = 85;    // spaceless match ("GuAn" vs "Gu An")
  else if (s1 === s2 && s1.length >= 6) nameScore = 60;    // season-normalised
  else if (u1 === u2 && u1.length >= 6) nameScore = 40;    // subtitle-normalised

  if (nameScore === 0) return { score: 0, nameScore: 0, overlap: 0 };

  let score = nameScore;

  // Season-number agreement / conflict (disambiguates per-season records)
  const sn1 = seasonNumber(candidateTitle);
  const sn2 = seasonNumber(dwTitle);
  if (sn1 !== null && sn2 !== null) {
    if (sn1 === sn2) score += 15;
    else score -= 20;
  }

  // Shared episodes reinforce the match (and break ties)
  const eps1 = new Set(candidateEps || []);
  let overlap = 0;
  for (const e of dwEps || []) if (eps1.has(e)) overlap++;
  score += overlap * 1.5;

  return { score, nameScore, overlap };
};

/**
 * Pick the best existing anime for an incoming (title, episodeNumbers) pair.
 *
 * @param {Array}  candidates     [{ _id, title, episodeNumbers?: number[] }]
 * @param {string} dwTitle        incoming title from the second source
 * @param {number[]} dwEps        incoming episode numbers
 * @returns {object|null}         best candidate or null when nothing is close
 */
const pickBestMatch = (candidates, dwTitle, dwEps) => {
  if (!candidates || !candidates.length) return null;

  let best = null;
  let bestScore = -1;

  for (const c of candidates) {
    const { score, nameScore } = scoreMatch(c.title, dwTitle, c.episodeNumbers || [], dwEps);
    // A name-level similarity is mandatory; the episode bonus alone is never
    // enough to merge two different shows.
    if (nameScore < 40) continue;
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }

  return best;
};

module.exports = {
  normalizeTitle,
  seasonKey,
  subtitleKey,
  seasonNumber,
  scoreMatch,
  pickBestMatch,
};
