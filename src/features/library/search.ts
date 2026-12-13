/**
 * Token-based, order-independent, accent- and punctuation-insensitive search matching shared
 * across the Furniture, Structure, Groups, Collections and Materials library search bars.
 */

const fold = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();

/** Replaces punctuation/hyphens/separators with spaces so `"Single-shelf"` splits into `"single shelf"`. */
const normalizeWords = (s: string): string => fold(s).replace(/[^a-z0-9]+/g, ' ').trim();

/** Strips punctuation/hyphens without inserting spaces so `"Single-shelf"` also matches `"singleshelf"`. */
const stripPunct = (s: string): string => fold(s).replace(/[^a-z0-9\s]+/g, '');

export interface PreparedQuery {
  raw: string;
  tokens: string[];
}

/** Pre-splits a user search string once per render before filtering a list. */
export function prepareSearchQuery(query: string): PreparedQuery {
  const raw = fold(query).trim();
  const norm = normalizeWords(query);
  return { raw, tokens: norm ? norm.split(/\s+/) : [] };
}

/**
 * True when every search word appears anywhere in `haystack` regardless of word order, accents,
 * or punctuation (e.g. `"Single shelf"` and `"shelf single"` both match `"Single floating wall shelf"`,
 * and `"single"`, `"shelf"`, `"single shelf"`, `"singleshelf"` all match `"Single-shelf"`).
 */
export function matchesPreparedQuery(haystack: string, pq: PreparedQuery): boolean {
  if (!pq.raw) return true;
  if (pq.tokens.length === 0) return fold(haystack).includes(pq.raw);
  const words = normalizeWords(haystack);
  let joined: string | null = null;
  return pq.tokens.every((tok) => {
    if (words.includes(tok)) return true;
    if (joined === null) joined = stripPunct(haystack);
    return joined.includes(tok);
  });
}

/** Convenience wrapper for one-off checks. */
export function matchesSearchText(haystack: string, query: string): boolean {
  return matchesPreparedQuery(haystack, prepareSearchQuery(query));
}
