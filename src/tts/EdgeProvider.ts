import { EdgeTTS, Constants } from "@andresaya/edge-tts";
import type { RawSynthesis, SynthesisRequest, TtsProvider, VoiceInfo } from "./TtsProvider";
import type { EdgeWordBoundary } from "./edgeTimings";
import { mapEdgeBoundaries } from "./edgeTimings";

export const EDGE_OUTPUT_FORMAT: string = Constants.OUTPUT_FORMAT.WEBM_24KHZ_16BIT_MONO_OPUS;
const MAX_ATTEMPTS = 3;
const RETRY_DELAYS_MS = [300, 900];
const TIMEOUT_MS = 15000;

/**
 * Microsoft Edge neural voices through @andresaya/edge-tts, which uses the current Edge endpoint
 * (api.msedgeservices.com). The older endpoint used by msedge-tts dropped 40-80% of requests in testing.
 * Each request opens its own connection; failed attempts are retried (Edge is free).
 */
export class EdgeProvider implements TtsProvider {
  readonly id = "edge" as const;

  private chain: Promise<unknown> = Promise.resolve();

  /** Kept for the composition root; the new endpoint has no long-lived connection to open. */
  async warmUp(_voiceId: string): Promise<void> {
    // Nothing to do.
  }

  async listVoices(): Promise<VoiceInfo[]> {
    const voices = await new EdgeTTS().getVoices();
    const result: VoiceInfo[] = [];
    for (const voice of voices) {
      result.push({ id: voice.ShortName, name: voice.FriendlyName, locale: voice.Locale });
    }
    return result;
  }

  /** Requests are serialized so read-ahead never competes with the block being played. */
  synthesize(request: SynthesisRequest, cancel: AbortSignal): Promise<RawSynthesis> {
    const self = this;
    function run(): Promise<RawSynthesis> {
      return self.synthesizeWithRetry(request, cancel);
    }
    const next = this.chain.then(run, run);
    this.chain = next.catch(ignore);
    return next;
  }

  dispose(): void {
    // No open connections.
  }

  private async synthesizeWithRetry(request: SynthesisRequest, cancel: AbortSignal): Promise<RawSynthesis> {
    let lastError: unknown;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      if (cancel.aborted) {
        throw new Error("Cancelled");
      }
      try {
        return await this.synthesizeOnce(request, cancel);
      } catch (error) {
        lastError = error;
        if (cancel.aborted) {
          break;
        }
        if (attempt < MAX_ATTEMPTS) {
          await delay(RETRY_DELAYS_MS[attempt - 1] ?? 1000);
        }
      }
    }
    throw new Error("Edge voice failed after " + MAX_ATTEMPTS + " attempts: " + describe(lastError));
  }

  private async synthesizeOnce(request: SynthesisRequest, cancel: AbortSignal): Promise<RawSynthesis> {
    const tts = new EdgeTTS();
    const result = await tts.generate(request.spokenText, request.voiceId, {
      outputFormat: EDGE_OUTPUT_FORMAT,
      timeout: TIMEOUT_MS,
      signal: cancel
    });
    if (result.audio.length === 0) {
      throw new Error("Edge returned no audio.");
    }
    const boundaries: EdgeWordBoundary[] = [];
    for (const word of result.wordBoundaries) {
      boundaries.push({ Offset: word.offset, Duration: word.duration, text: { Text: word.text, Length: word.text.length } });
    }
    return {
      audio: new Uint8Array(result.audio),
      extension: "webm",
      mimeType: "audio/webm",
      timings: mapEdgeBoundaries(request.spokenText, boundaries),
      outputFormat: EDGE_OUTPUT_FORMAT
    };
  }
}

function delay(ms: number): Promise<void> {
  return new Promise(function wait(resolve) {
    setTimeout(resolve, ms);
  });
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function ignore(): void {
  // Keeps the request chain alive after a failure.
}
