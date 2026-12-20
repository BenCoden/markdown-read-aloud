/**
 * Splits code identifiers into spoken words (requirements section 10.2).
 * GetOrderById -> "Get Order By Id"; _repository -> "repository"; XMLParser -> "XML Parser"; Grid1 -> "Grid 1".
 */
export function splitIdentifier(identifier: string): string[] {
  let name = identifier;
  if (name.startsWith("this.")) {
    name = name.slice(5);
  }
  name = name.replace(/^_+/, "").replace(/^@/, "");

  const words: string[] = [];
  const pieces = name.split(/[_\s]+/);
  for (const piece of pieces) {
    if (piece.length === 0) {
      continue;
    }
    // Acronym run before a capitalized word, a capitalized or lowercase word, a remaining acronym run, or digits.
    const matches = piece.match(/[A-Z]+(?=[A-Z][a-z])|[A-Z]?[a-z]+|[A-Z]+|\d+/g);
    if (matches !== null) {
      for (const match of matches) {
        words.push(match);
      }
    }
  }
  return words;
}

/** Spells all-caps acronyms letter by letter so voices don't try to pronounce them ("XML" -> "X M L"). */
export function spellAcronym(word: string): string {
  if (word.length >= 2 && word.length <= 5 && /^[A-Z]+$/.test(word)) {
    return word.split("").join(" ");
  }
  return word;
}

/** Splits, applies the pronunciation dictionary to whole words, and spells acronyms. */
export function speakIdentifier(identifier: string, pronunciation: Record<string, string>): string {
  const spoken: string[] = [];
  for (const word of splitIdentifier(identifier)) {
    const replacement = pronunciation[word];
    if (replacement !== undefined) {
      spoken.push(replacement);
    } else {
      spoken.push(spellAcronym(word));
    }
  }
  return spoken.join(" ");
}
