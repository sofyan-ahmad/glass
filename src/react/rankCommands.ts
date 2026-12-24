/** The parts of a command that a search looks at. */
export interface Searchable {
  label: string;
  /** Other words people may type for it. */
  keywords?: readonly string[];
}

const EXACT = 1000;
const STARTS = 800;
const WORD_STARTS = 600;
const CONTAINS = 400;
const LETTERS = 200;
/** A match in a keyword counts a little less than the same match in the label. */
const KEYWORD_PENALTY = 50;

/** Lower case, with the accents taken off: "Réglages" is found by "reglages". */
const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();

/** Where `letter` first starts a word of `text`, or -1. */
function startOfWord(text: string, letter: string): number {
  if (text.startsWith(letter)) return 0;
  const at = text.indexOf(` ${letter}`);
  return at === -1 ? -1 : at + 1;
}

/** How well `query` matches `text`, both folded: higher is better, 0 is not at all. */
function score(text: string, query: string): number {
  if (text === query) return EXACT;
  if (text.startsWith(query)) return STARTS;
  const at = text.indexOf(query);
  if (at !== -1) return /[\s\-_/.:]/.test(text[at - 1] ?? '') ? WORD_STARTS : CONTAINS;

  // The letters in order with others between them ("ntk" in "new ticket"). The first has to
  // start a word, or a short query would match nearly everything. The more of the others start
  // a word or follow each other, the better.
  let from = startOfWord(text, query[0] ?? '');
  if (from === -1) return 0;
  let bonus = 0;
  for (const letter of query.replace(/\s/g, '')) {
    const found = text.indexOf(letter, from);
    if (found === -1) return 0;
    if (found === 0 || text[found - 1] === ' ') bonus += 10;
    else if (found === from) bonus += 5;
    from = found + 1;
  }
  return Math.min(LETTERS + bonus, CONTAINS - 1);
}

/**
 * The items that match `query`, best first; equal matches keep the order they came in. With
 * nothing typed, all of them. Pure.
 */
export function rankCommands<T extends Searchable>(items: readonly T[], query: string): T[] {
  const wanted = fold(query);
  if (!wanted) return [...items];
  return items
    .map((item) => ({
      item,
      score: Math.max(
        score(fold(item.label), wanted),
        ...(item.keywords ?? []).map((word) => score(fold(word), wanted) - KEYWORD_PENALTY),
      ),
    }))
    .filter((match) => match.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((match) => match.item);
}
