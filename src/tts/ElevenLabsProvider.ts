import type { RawSynthesis, SynthesisRequest, TtsProvider, VoiceInfo } from "./TtsProvider";
import { NotImplementedError } from "./TtsProvider";

/** ElevenLabs (Sprint 3, with-timestamps endpoint). Stub until its sprint. */
export class ElevenLabsProvider implements TtsProvider {
  readonly id = "elevenlabs" as const;

  async listVoices(): Promise<VoiceInfo[]> {
    return [];
  }

  async synthesize(_request: SynthesisRequest, _cancel: AbortSignal): Promise<RawSynthesis> {
    throw new NotImplementedError("ElevenLabs synthesis");
  }
}
