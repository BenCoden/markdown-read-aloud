/**
 * Pronunciation dictionary: written word -> how the voice should say it.
 *
 * Fixes are respellings, not phonetic markup. The free Edge endpoint does not reliably honor IPA
 * phonemes, and a respelling works the same in Edge, Windows and ElevenLabs.
 *
 * Matching is whole-word and case-sensitive. Keys may contain dots, "#", "+" and spaces
 * ("ASP.NET", "C#", "e.g."). Longer keys win, so "ASP.NET" is matched before ".NET".
 */
export const BUILT_IN_PRONUNCIATION: Readonly<Record<string, string>> = {
  // Languages and platforms
  "C#": "C sharp",
  "F#": "F sharp",
  "ASP.NET": "A S P dot net",
  ".NET": "dot net",
  JSON: "jay-son",
  YAML: "yammel",
  SQL: "sequel",
  PostgreSQL: "post-gress Q L",
  GUID: "goo-id",
  UUID: "U U I D",
  nginx: "engine X",
  kubectl: "cube control",
  K8s: "kubernetes",
  OAuth: "oh-auth",
  Vite: "veet",
  Wisej: "wiz J",
  Claude: "clawed",
  README: "read me",

  // Acronyms voices try to say as words
  npm: "N P M",
  CLI: "C L I",
  IDE: "I D E",
  API: "A P I",
  UI: "U I",

  // Code words
  async: "ay-sink",
  enum: "ee-num",
  char: "car",
  regex: "rej-ex",
  sudo: "soo-doo",
  iframe: "eye-frame",
  stdin: "standard in",
  stdout: "standard out",

  // Identifier pieces
  Id: "I D",
  Dto: "D T O",
  Db: "database",

  // Abbreviations
  "e.g.": "for example",
  "i.e.": "that is",
  "etc.": "et cetera",
  vs: "versus",
  "vs.": "versus"
};

/**
 * Built-in entries overlaid with the user's `readAloud.pronunciation` setting.
 * A user value of "" turns the built-in entry off.
 */
export function mergePronunciation(user: Record<string, string>): Record<string, string> {
  const merged: Record<string, string> = {};
  for (const key of Object.keys(BUILT_IN_PRONUNCIATION)) {
    merged[key] = BUILT_IN_PRONUNCIATION[key];
  }
  for (const key of Object.keys(user)) {
    const value = user[key];
    if (typeof value !== "string") {
      continue;
    }
    if (value.trim().length === 0) {
      delete merged[key];
    } else {
      merged[key] = value;
    }
  }
  return merged;
}

const matcherCache = new WeakMap<Record<string, string>, RegExp | null>();

/** Replaces dictionary words in prose text. Words that touch letters or digits are left alone. */
export function applyPronunciation(text: string, dictionary: Record<string, string>): string {
  const matcher = matcherFor(dictionary);
  if (matcher === null) {
    return text;
  }
  matcher.lastIndex = 0;
  return text.replace(matcher, function replaceWord(word: string): string {
    const spoken = dictionary[word];
    return spoken === undefined ? word : spoken;
  });
}

function matcherFor(dictionary: Record<string, string>): RegExp | null {
  const cached = matcherCache.get(dictionary);
  if (cached !== undefined) {
    return cached;
  }
  const keys = Object.keys(dictionary).filter(isUsableKey);
  keys.sort(longestFirst);
  let matcher: RegExp | null = null;
  if (keys.length > 0) {
    const alternatives = keys.map(escapeRegExp).join("|");
    matcher = new RegExp("(?<![A-Za-z0-9_])(?:" + alternatives + ")(?![A-Za-z0-9_])", "g");
  }
  matcherCache.set(dictionary, matcher);
  return matcher;
}

function isUsableKey(key: string): boolean {
  return key.trim().length > 0;
}

function longestFirst(a: string, b: string): number {
  return b.length - a.length;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * The user's setting after fixing one word. `spoken` "" means "use the voice's own reading":
 * built-in words get an explicit "" so the built-in entry is turned off; other words are removed.
 * A value equal to the built-in entry needs no override and is removed.
 */
export function pronunciationUpdate(user: Record<string, string>, word: string, spoken: string): Record<string, string> {
  const next: Record<string, string> = {};
  for (const key of Object.keys(user)) {
    next[key] = user[key];
  }
  const builtIn = BUILT_IN_PRONUNCIATION[word];
  if (spoken.length === 0) {
    if (builtIn !== undefined) {
      next[word] = "";
    } else {
      delete next[word];
    }
  } else if (spoken === builtIn) {
    delete next[word];
  } else {
    next[word] = spoken;
  }
  return next;
}

/** The user's setting with one entry set, or removed when `spoken` is undefined. */
export function withUserEntry(user: Record<string, string>, word: string, spoken: string | undefined): Record<string, string> {
  const next: Record<string, string> = {};
  for (const key of Object.keys(user)) {
    if (key !== word) {
      next[key] = user[key];
    }
  }
  if (spoken !== undefined) {
    next[word] = spoken;
  }
  return next;
}
