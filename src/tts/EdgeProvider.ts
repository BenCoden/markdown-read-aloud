import type { RawSynthesis, SynthesisRequest, TtsProvider, VoiceInfo } from "./TtsProvider";
import { NotImplementedError } from "./TtsProvider";

/** Edge neural voices (Sprint 1, msedge-tts). Stub until its sprint. */
export class EdgeProvider implements TtsProvider {
  readonly id = "edge" as const;

  async listVoices(): Promise<VoiceInfo[]> {
    return [];
  }

  async synthesize(_request: SynthesisRequest, _cancel: AbortSignal): Promise<RawSynthesis> {
    throw new NotImplementedError("Edge synthesis");
  }
}
