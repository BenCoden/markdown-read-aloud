import type { AudioCache, CachedAudio } from "../cache/AudioCache";
import { computeCacheKey, normalizeSpokenText } from "../cache/CacheKey";
import type { TtsProvider } from "./TtsProvider";

export interface VoiceChoice {
  provider: TtsProvider;
  voiceId: string;
  modelId: string;
  voiceSettings: Record<string, unknown>;
  outputFormat: string;
}

export interface SynthesisResult extends CachedAudio {
  fromCache: boolean;
}

/**
 * Cache lookup plus in-flight de-duplication (requirements section 12.3).
 * The same text and voice is never requested twice: concurrent callers share one request,
 * and later callers get the cached file.
 */
export class SynthesisService {
  private readonly inFlight = new Map<string, Promise<SynthesisResult>>();

  constructor(private readonly cache: AudioCache) {}

  async synthesize(spokenText: string, voice: VoiceChoice, cancel: AbortSignal): Promise<SynthesisResult> {
    const text = normalizeSpokenText(spokenText);
    const key = computeCacheKey({
      providerId: voice.provider.id,
      voiceId: voice.voiceId,
      modelId: voice.modelId,
      voiceSettings: voice.voiceSettings,
      outputFormat: voice.outputFormat,
      spokenText: text
    });

    const cached = await this.cache.get(voice.provider.id, key);
    if (cached !== undefined) {
      return { ...cached, fromCache: true };
    }

    const existing = this.inFlight.get(key);
    if (existing !== undefined) {
      return existing;
    }

    const request = this.request(key, text, voice, cancel);
    this.inFlight.set(key, request);
    try {
      return await request;
    } finally {
      this.inFlight.delete(key);
    }
  }

  get pendingCount(): number {
    return this.inFlight.size;
  }

  private async request(key: string, text: string, voice: VoiceChoice, cancel: AbortSignal): Promise<SynthesisResult> {
    const raw = await voice.provider.synthesize(
      { spokenText: text, voiceId: voice.voiceId, modelId: voice.modelId, voiceSettings: voice.voiceSettings },
      cancel
    );
    const stored = await this.cache.put(voice.provider.id, key, raw.audio, raw.extension, raw.mimeType, raw.timings, text.length);
    return { ...stored, fromCache: false };
  }
}
