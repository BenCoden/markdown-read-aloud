import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import type { Readable } from "node:stream";
import type { RawSynthesis, SynthesisRequest, TtsProvider, VoiceInfo } from "./TtsProvider";
import type { EdgeWordBoundary } from "./edgeTimings";
import { escapeXml, mapEdgeBoundaries, parseEdgeMetadataChunk } from "./edgeTimings";

export const EDGE_OUTPUT_FORMAT: string = OUTPUT_FORMAT.WEBM_24KHZ_16BIT_MONO_OPUS;
const FORMAT = OUTPUT_FORMAT.WEBM_24KHZ_16BIT_MONO_OPUS;
const MAX_ATTEMPTS = 4;
const RETRY_DELAYS_MS = [250, 600, 1200];

/**
 * Microsoft Edge neural voices through msedge-tts (unofficial Read Aloud endpoint).
 * One WebSocket connection is kept open and reused; it is recreated after any failure.
 * Requests are serialized so a voice change can't race an in-progress request.
 */
export class EdgeProvider implements TtsProvider {
  readonly id = "edge" as const;

  private client: MsEdgeTTS | undefined;
  private clientVoice = "";
  private chain: Promise<unknown> = Promise.resolve();

  /** Opens the connection early so the first click doesn't pay the handshake cost. */
  async warmUp(voiceId: string): Promise<void> {
    try {
      await this.ensureClient(voiceId);
    } catch {
      // Reported on the first real request instead.
    }
  }

  async listVoices(): Promise<VoiceInfo[]> {
    const client = new MsEdgeTTS();
    const voices = await client.getVoices();
    client.close();
    const result: VoiceInfo[] = [];
    for (const voice of voices) {
      result.push({ id: voice.ShortName, name: voice.FriendlyName, locale: voice.Locale });
    }
    return result;
  }

  synthesize(request: SynthesisRequest, cancel: AbortSignal): Promise<RawSynthesis> {
    const self = this;
    function run(): Promise<RawSynthesis> {
      return self.synthesizeNow(request, cancel);
    }
    const next = this.chain.then(run, run);
    this.chain = next.catch(ignore);
    return next;
  }

  dispose(): void {
    this.resetClient();
  }

  /**
   * The Edge endpoint sometimes closes a stream before sending audio ("no turn.end received").
   * Edge is free, so failed attempts are retried on a fresh connection (MAX_ATTEMPTS total).
   */
  private async synthesizeNow(request: SynthesisRequest, cancel: AbortSignal): Promise<RawSynthesis> {
    let lastError: unknown;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      if (cancel.aborted) {
        throw new Error("Cancelled");
      }
      try {
        const client = await this.ensureClient(request.voiceId);
        const { audioStream, metadataStream } = client.toStream(escapeXml(request.spokenText));
        const collected = await collect(audioStream, metadataStream, cancel);
        return {
          audio: collected.audio,
          extension: "webm",
          mimeType: "audio/webm",
          timings: mapEdgeBoundaries(request.spokenText, collected.boundaries),
          outputFormat: FORMAT
        };
      } catch (error) {
        lastError = error;
        this.resetClient();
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

  private async ensureClient(voiceId: string): Promise<MsEdgeTTS> {
    if (this.client !== undefined && this.clientVoice === voiceId) {
      return this.client;
    }
    if (this.client === undefined) {
      this.client = new MsEdgeTTS({ connectionTimeoutMs: 10000, synthesisTimeoutMs: 30000 });
    }
    try {
      await this.client.setMetadata(voiceId, FORMAT, { wordBoundaryEnabled: true });
    } catch (error) {
      this.resetClient();
      throw error;
    }
    this.clientVoice = voiceId;
    return this.client;
  }

  private resetClient(): void {
    if (this.client !== undefined) {
      try {
        this.client.close();
      } catch {
        // Already closed.
      }
    }
    this.client = undefined;
    this.clientVoice = "";
  }
}

interface Collected {
  audio: Uint8Array;
  boundaries: EdgeWordBoundary[];
}

function collect(audioStream: Readable, metadataStream: Readable | null, cancel: AbortSignal): Promise<Collected> {
  return new Promise(function executor(resolve, reject) {
    const chunks: Buffer[] = [];
    const boundaries: EdgeWordBoundary[] = [];
    let failed: Error | undefined;
    let settled = false;

    function onAudio(chunk: Buffer): void {
      chunks.push(chunk);
    }
    function onMetadata(chunk: Buffer): void {
      for (const boundary of parseEdgeMetadataChunk(chunk.toString())) {
        boundaries.push(boundary);
      }
    }
    function finish(error: Error | undefined): void {
      if (settled) {
        return;
      }
      settled = true;
      cancel.removeEventListener("abort", onAbort);
      if (error !== undefined) {
        reject(error);
        return;
      }
      const audio = Buffer.concat(chunks);
      if (audio.length === 0) {
        reject(new Error("Edge returned no audio."));
        return;
      }
      resolve({ audio: new Uint8Array(audio), boundaries });
    }
    function onClose(): void {
      finish(failed);
    }
    /** Both streams can emit errors; an unhandled stream error would crash the extension host. */
    function onError(error: Error): void {
      failed = failed ?? error;
    }
    function onAbort(): void {
      failed = new Error("Cancelled");
      audioStream.destroy();
    }

    cancel.addEventListener("abort", onAbort);
    audioStream.on("data", onAudio);
    audioStream.on("close", onClose);
    audioStream.on("error", onError);
    if (metadataStream !== null) {
      metadataStream.on("data", onMetadata);
      metadataStream.on("error", onError);
    }
  });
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
