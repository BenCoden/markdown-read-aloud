import { mkdir, readFile, writeFile, stat, rm } from "node:fs/promises";
import { join } from "node:path";
import type { ProviderId } from "./CacheKey";
import type { WordTiming } from "../tts/TtsProvider";

export interface CachedAudio {
  key: string;
  audioPath: string;
  mimeType: string;
  timings: WordTiming[];
}

interface Sidecar {
  extension: string;
  mimeType: string;
  timings: WordTiming[];
  chars: number;
  createdAt: string;
}

/**
 * Disk cache: <root>/<provider>/<key[0..2]>/<key>.<ext> plus <key>.json (requirements section 12.2).
 * Sprint 2 adds the size index and LRU eviction for free voices.
 */
export class AudioCache {
  constructor(private readonly root: string) {}

  async get(provider: ProviderId, key: string): Promise<CachedAudio | undefined> {
    const folder = this.folder(provider, key);
    let sidecar: Sidecar;
    try {
      sidecar = JSON.parse(await readFile(join(folder, key + ".json"), "utf8")) as Sidecar;
    } catch {
      return undefined;
    }
    const audioPath = join(folder, key + "." + sidecar.extension);
    try {
      await stat(audioPath);
    } catch {
      return undefined;
    }
    return { key, audioPath, mimeType: sidecar.mimeType, timings: sidecar.timings };
  }

  async put(
    provider: ProviderId,
    key: string,
    audio: Uint8Array,
    extension: string,
    mimeType: string,
    timings: WordTiming[],
    chars: number
  ): Promise<CachedAudio> {
    const folder = this.folder(provider, key);
    await mkdir(folder, { recursive: true });
    const audioPath = join(folder, key + "." + extension);
    await writeFile(audioPath, audio);
    const sidecar: Sidecar = { extension, mimeType, timings, chars, createdAt: new Date().toISOString() };
    // Sidecar last: an entry only counts as cached once both files exist.
    await writeFile(join(folder, key + ".json"), JSON.stringify(sidecar));
    return { key, audioPath, mimeType, timings };
  }

  /** Removes one provider's cache. ElevenLabs is only cleared by explicit user action. */
  async clear(provider: ProviderId): Promise<void> {
    await rm(join(this.root, provider), { recursive: true, force: true });
  }

  private folder(provider: ProviderId, key: string): string {
    return join(this.root, provider, key.slice(0, 2));
  }
}
