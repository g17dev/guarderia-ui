import Fuse from "fuse.js";
import { personalBelongingCatalog } from "./personalBelongingCatalog.ts";
import { normalizePersonalText, personalWords, pluralAlias, pluralAdjectiveAlias } from "./personalBelongingText.ts";

const variants = (text: string) => [...new Set([normalizePersonalText(text), pluralAlias(text), pluralAdjectiveAlias(text)])];
const aliases = personalBelongingCatalog.filter(category => category.id !== "generic").flatMap(category => [
  ...[...new Set([category.name, ...category.aliases].flatMap(variants))]
    .map(text => ({ category, text, words: text.split(" "), identityWords: text.split(" ").map((_, i) => i) })),
  ...category.patterns.flatMap(pattern => variants(pattern.expression).map(text => ({ category, text, words: text.split(" "), identityWords: pattern.identityWords }))),
])
  .sort((a, b) => b.words.length - a.words.length || b.text.length - a.text.length);
type Alias = typeof aliases[number];
type Words = ReturnType<typeof personalWords>;
type Match = Alias & { positions: number[] };

// One index per module. Search candidate noun phrases, never the full description.
// .30 also retrieves adjacent transpositions; oneTypo below rejects unrelated
// substrings, short words and candidates with more than one changed word.
const index = new Fuse(aliases, { keys: ["text"], includeScore: true, threshold: .30, ignoreLocation: true, minMatchCharLength: 4 });
const maxWords = Math.max(...aliases.map(alias => alias.words.length));
export function exactPersonalMatch(words: Words) {
  return aliases.find(alias => alias.words.every((word, position) => words[position]?.value === word));
}

// A compound may contain a short description after its head noun:
// "dinosaurio verde de juguete", "bolsa azul de tela", "vaso rosa entrenador".
// Keep the qualifier intact, and reject gaps containing another object or clause.
function contextualMatches(words: Words): Match[] {
  return aliases.filter(alias => alias.words.length > 1 && alias.words[0] === words[0]?.value).flatMap(alias => {
    const matches: Match[] = [];
    for (let tail = 2; tail <= Math.min(5, words.length - alias.words.length + 1); tail++) {
      if (!alias.words.slice(1).every((word, i) => words[tail + i]?.value === word)) continue;
      const gap = words.slice(1, tail);
      if (gap.some((word, i) => /^(?:con|para|sin|y|e|o|un|una|uno|dos|tres|\d+)$/.test(word.value)
        || exactPersonalMatch(gap.slice(i)))) continue;
      const positions = [0, ...alias.words.slice(1).map((_, i) => tail + i)];
      matches.push({ ...alias, positions: alias.identityWords.map(i => positions[i]) });
    }
    return matches;
  });
}
function oneTypo(a: string, b: string) {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  if (a.length === b.length) {
    const positions = [...a].flatMap((char, i) => char === b[i] ? [] : [i]);
    return positions.length === 1 || positions.length === 2 && positions[1] === positions[0] + 1
      && a[positions[0]] === b[positions[1]] && a[positions[1]] === b[positions[0]];
  }
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  let i = 0;
  while (i < short.length && short[i] === long[i]) i++;
  return short.slice(i) === long.slice(i + 1);
}
export function recognizePersonalWords(words: Words): { status: "recognized" | "ambiguous" | "unknown"; match?: Match } {
  const exact = exactPersonalMatch(words);
  const contextual = contextualMatches(words);
  const exactCandidates = [...(exact ? [{ ...exact, positions: [...exact.identityWords] }] : []), ...contextual]
    .sort((a, b) => b.words.length - a.words.length);
  if (exactCandidates.length) {
    const best = exactCandidates[0];
    if (exactCandidates.some(candidate => candidate.words.length === best.words.length && candidate.category.id !== best.category.id)) return { status: "ambiguous" };
    return { status: "recognized", match: best };
  }
  const candidates = new Map<string, { alias: Alias; score: number }>();
  for (let length = 1; length <= Math.min(maxWords, words.length); length++) {
    const phrase = words.slice(0, length).map(word => word.value);
    if (phrase.join(" ").length < 5) continue;
    for (const { item, score = 1 } of index.search(phrase.join(" "), { limit: 8 })) {
      if (item.words.length !== length || score > .30
        || item.words.filter((word, i) => word !== phrase[i]).length > 1
        || !item.words.every((word, i) => oneTypo(word, phrase[i]))) continue;
      const previous = candidates.get(item.category.id);
      if (!previous || score < previous.score) candidates.set(item.category.id, { alias: item, score });
    }
  }
  const ranked = [...candidates.values()].sort((a, b) => a.score - b.score);
  if (!ranked.length) return { status: "unknown" };
  if (ranked[1] && ranked[1].score - ranked[0].score < .06) return { status: "ambiguous" };
  return { status: "recognized", match: { ...ranked[0].alias, positions: [...ranked[0].alias.identityWords] } };
}
