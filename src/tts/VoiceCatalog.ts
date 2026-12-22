import type * as vscode from "vscode";
import type { TtsProvider, VoiceInfo } from "./TtsProvider";

const STATE_KEY = "readAloud.voiceCatalog";
const TTL_MS = 24 * 60 * 60 * 1000;

interface StoredCatalog {
  provider: string;
  fetchedAt: number;
  voices: VoiceInfo[];
}

/** Voice list per provider, cached in globalState for 24 hours so the sidebar opens instantly. */
export class VoiceCatalog {
  constructor(
    private readonly state: vscode.Memento,
    private readonly provider: TtsProvider
  ) {}

  async get(): Promise<VoiceInfo[]> {
    const stored = this.state.get<StoredCatalog>(STATE_KEY + "." + this.provider.id);
    if (stored !== undefined && Date.now() - stored.fetchedAt < TTL_MS && stored.voices.length > 0) {
      return stored.voices;
    }
    const voices = sortVoices(await this.provider.listVoices());
    const record: StoredCatalog = { provider: this.provider.id, fetchedAt: Date.now(), voices };
    await this.state.update(STATE_KEY + "." + this.provider.id, record);
    return voices;
  }
}

/** English (United States) first, then other English locales, then everything else; by locale, then name. */
export function sortVoices(voices: VoiceInfo[]): VoiceInfo[] {
  const copy = voices.slice();
  copy.sort(compareVoices);
  return copy;
}

function localeRank(locale: string): number {
  if (locale === "en-US") {
    return 0;
  }
  if (locale.startsWith("en-")) {
    return 1;
  }
  return 2;
}

function compareVoices(a: VoiceInfo, b: VoiceInfo): number {
  const rank = localeRank(a.locale) - localeRank(b.locale);
  if (rank !== 0) {
    return rank;
  }
  const locale = a.localeName.localeCompare(b.localeName);
  if (locale !== 0) {
    return locale;
  }
  return a.name.localeCompare(b.name);
}
