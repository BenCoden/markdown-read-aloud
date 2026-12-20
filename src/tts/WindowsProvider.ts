import type { RawSynthesis, SynthesisRequest, TtsProvider, VoiceInfo } from "./TtsProvider";
import { NotImplementedError } from "./TtsProvider";

/** Windows offline voices (Sprint 5, System.Speech). Stub until its sprint. */
export class WindowsProvider implements TtsProvider {
  readonly id = "windows" as const;

  async listVoices(): Promise<VoiceInfo[]> {
    return [];
  }

  async synthesize(_request: SynthesisRequest, _cancel: AbortSignal): Promise<RawSynthesis> {
    throw new NotImplementedError("Windows synthesis");
  }
}
