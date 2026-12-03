export const normalizePersonalText = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es-MX").trim().replace(/\s+/g, " ");
export const personalWords = (text: string) => [...text.matchAll(/[\p{L}\p{M}\p{N}]+/gu)].map(match => ({ value: normalizePersonalText(match[0]), start: match.index, end: match.index + match[0].length }));
const numbers: Record<string, number> = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10 };
export function explicitQuantity(word: string) {
  return /^\d+$/.test(word) ? Number(word) : numbers[word];
}
export function extractPersonalQuantity(text: string) {
  const words = personalWords(text);
  const numericPrefix = text.match(/^\s*(-?\d+(?:[.,]\d+)?)\s+/);
  if (numericPrefix) {
    return { quantity: Number(numericPrefix[1].replace(",", ".")), words: words.filter(word => word.start >= numericPrefix[0].length) };
  }
  const amount = explicitQuantity(words[0]?.value ?? "");
  const skip = amount !== undefined ? 1 : ["el", "la", "los", "las", "mi"].includes(words[0]?.value) ? 1 : 0;
  return { quantity: amount ?? 1, words: words.slice(skip) };
}
export function pluralAlias(alias: string) {
  const [head, ...tail] = normalizePersonalText(alias).split(" ");
  const plural = head.endsWith("s") ? head : head.endsWith("z") ? `${head.slice(0, -1)}ces` : `${head}${/[aeiou]$/.test(head) ? "s" : "es"}`;
  return [plural, ...tail].join(" ");
}

export function pluralAdjectiveAlias(alias: string) {
  const words = pluralAlias(alias).split(" ");
  if (words.length === 2 && ["ecologica", "plastica", "termica", "entrenador", "corporal", "dental", "solar", "antibacterial", "liquido", "escolar", "infantil", "ligera"].includes(words[1])) words[1] = pluralAlias(words[1]);
  return words.join(" ");
}
export function remainingDetails(text: string, words: ReturnType<typeof personalWords>, positions: number[]) {
  let cursor = words[0].start;
  const fragments: string[] = [];
  for (const position of positions) {
    fragments.push(text.slice(cursor, words[position].start));
    cursor = words[position].end;
  }
  fragments.push(text.slice(cursor));
  const details = fragments.join("").replace(/\s+/g, " ").trim().replace(/^[,:;-]+\s*/, "").replace(/^(?:de|del)\s+/i, "");
  // Sentence case for descriptions, preserving mixed-case brands such as iPad.
  const firstWord = details.match(/^[\p{L}\p{N}]+/u)?.[0] ?? "";
  return /\p{Lu}/u.test(firstWord.slice(1)) ? details : details.replace(/^\p{L}/u, letter => letter.toLocaleUpperCase("es-MX"));
}

// A second object needs separate handling; color lists and character names do not.
export function containsMultipleObjects(text: string, beginsWithArticle: (text: string) => boolean) {
  return [...text.matchAll(/[,;+/]\s*|\s+(?:y|e|o|más)\s+|\s+con\s+(?=(?:un|una|dos|tres|\d+)\b)/gi)].some(match => {
    const rest = text.slice(match.index + match[0].length).trim();
    const words = personalWords(rest);
    return explicitQuantity(words[0]?.value ?? "") !== undefined || beginsWithArticle(rest);
  });
}

export function mentionsMedication(text: string) {
  return /\b(?:medicamentos?|medicinas?|tratamientos?|jarabes?|pastillas?|antibioticos?|paracetamol|ibuprofeno|insulina|inhalador|salbutamol|medicad[oa]s?)\b/.test(normalizePersonalText(text))
    || /\bgotas (?:medicinales|oftalmicas)\b/.test(normalizePersonalText(text));
}
