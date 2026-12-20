import * as assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AudioCache } from "../../src/cache/AudioCache";
import { SynthesisService } from "../../src/tts/SynthesisService";
import type { VoiceChoice } from "../../src/tts/SynthesisService";
import type { RawSynthesis, SynthesisRequest, TtsProvider, VoiceInfo } from "../../src/tts/TtsProvider";

class FakeProvider implements TtsProvider {
  readonly id = "elevenlabs" as const;
  calls = 0;
  release: (() => void) | undefined;
  hold = false;

  async listVoices(): Promise<VoiceInfo[]> {
    return [];
  }

  async synthesize(request: SynthesisRequest): Promise<RawSynthesis> {
    this.calls++;
    if (this.hold) {
      const self = this;
      await new Promise<void>(function wait(resolve) {
        self.release = resolve;
      });
    }
    return {
      audio: new TextEncoder().encode("audio:" + request.spokenText),
      extension: "mp3",
      mimeType: "audio/mpeg",
      timings: [{ spokenStart: 0, spokenEnd: 6, startMs: 0, endMs: 300 }],
      outputFormat: "mp3_44100_128"
    };
  }
}

describe("SynthesisService", function () {
  let folder: string;
  let provider: FakeProvider;
  let service: SynthesisService;
  let voice: VoiceChoice;
  const signal = new AbortController().signal;

  beforeEach(async function () {
    folder = await mkdtemp(join(tmpdir(), "mra-"));
    provider = new FakeProvider();
    service = new SynthesisService(new AudioCache(folder));
    voice = { provider, voiceId: "v", modelId: "m", voiceSettings: {}, outputFormat: "mp3_44100_128" };
  });

  afterEach(async function () {
    await rm(folder, { recursive: true, force: true });
  });

  it("calls the provider once, then serves the cache (E8-4)", async function () {
    const first = await service.synthesize("Return order.", voice, signal);
    const second = await service.synthesize("Return order.", voice, signal);
    const spaced = await service.synthesize("  Return   order. ", voice, signal);
    assert.equal(provider.calls, 1);
    assert.equal(first.fromCache, false);
    assert.equal(second.fromCache, true);
    assert.equal(spaced.fromCache, true);
    assert.equal(second.audioPath, first.audioPath);
  });

  it("survives a new service instance (restart) without another call", async function () {
    await service.synthesize("Return order.", voice, signal);
    const restarted = new SynthesisService(new AudioCache(folder));
    const result = await restarted.synthesize("Return order.", voice, signal);
    assert.equal(provider.calls, 1);
    assert.equal(result.fromCache, true);
  });

  it("makes exactly one request for 5 concurrent clicks (E8-5)", async function () {
    provider.hold = true;
    const requests: Promise<unknown>[] = [];
    for (let click = 0; click < 5; click++) {
      requests.push(service.synthesize("Same block.", voice, signal));
    }
    // Let all five reach the in-flight check.
    await new Promise(function wait(resolve) {
      setTimeout(resolve, 20);
    });
    provider.release?.();
    await Promise.all(requests);
    assert.equal(provider.calls, 1);
    assert.equal(service.pendingCount, 0);
  });

  it("makes separate requests for different text or voice", async function () {
    await service.synthesize("One.", voice, signal);
    await service.synthesize("Two.", voice, signal);
    await service.synthesize("One.", { ...voice, voiceId: "other" }, signal);
    assert.equal(provider.calls, 3);
  });
});
