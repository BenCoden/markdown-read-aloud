import type { ProviderId } from "../cache/CacheKey";

export interface VoiceInfo {
  id: string;
  name: string;
  locale: string;
}

export interface WordTiming {
  /** Char offsets in spokenText. */
  spokenStart: number;
  spokenEnd: number;
  startMs: number;
  endMs: number;
}

export interface SynthesisRequest {
  spokenText: string;
  voiceId: string;
  modelId: string;
  voiceSettings: Record<string, unknown>;
}

export interface RawSynthesis {
  audio: Uint8Array;
  /** File extension without the dot: "webm", "mp3" or "wav". */
  extension: string;
  mimeType: string;
  timings: WordTiming[];
  outputFormat: string;
}

export interface TtsProvider {
  readonly id: ProviderId;
  listVoices(): Promise<VoiceInfo[]>;
  synthesize(request: SynthesisRequest, cancel: AbortSignal): Promise<RawSynthesis>;
}

export class NotImplementedError extends Error {
  constructor(feature: string) {
    super(feature + " is not implemented yet.");
    this.name = "NotImplementedError";
  }
}
