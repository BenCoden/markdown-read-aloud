import type { WordTiming } from "../../src/tts/TtsProvider";

export interface PlayerEvents {
  ended(blockId: string): void;
  error(blockId: string, message: string): void;
  word(blockId: string, timing: WordTiming | undefined): void;
}

interface PendingAudio {
  bytes: Uint8Array;
  mimeType: string;
}

/**
 * Plays block audio through ONE persistent <audio> element.
 *
 * VS Code webviews only allow media playback started by a user gesture, and that permission lapses a few
 * seconds after the click. A media element that has played once inside a gesture stays unlocked, so the
 * element is unlocked on the first click in the Reader and every later block reuses it by swapping its
 * source. Speed uses playbackRate (pitch preserved), never re-synthesis.
 */
export class Player {
  private readonly audio: HTMLAudioElement;
  private currentUrl: string | undefined;
  private currentBlockId: string | undefined;
  private timings: WordTiming[] = [];
  private rate = 1;
  private frame = 0;
  private unlocked = false;
  private readonly preloaded = new Map<string, PendingAudio>();

  constructor(private readonly events: PlayerEvents) {
    this.tick = this.tick.bind(this);
    this.onEnded = this.onEnded.bind(this);
    this.onError = this.onError.bind(this);
    this.audio = new Audio();
    this.audio.preservesPitch = true;
    this.audio.addEventListener("ended", this.onEnded);
    this.audio.addEventListener("error", this.onError);
  }

  get isUnlocked(): boolean {
    return this.unlocked;
  }

  /**
   * Call synchronously from a click or key handler. Plays a few milliseconds of silence so the element
   * is allowed to play later without another gesture.
   */
  unlock(): void {
    if (this.unlocked || this.currentBlockId !== undefined) {
      return;
    }
    const self = this;
    const url = URL.createObjectURL(new Blob([silentWav()], { type: "audio/wav" }));
    this.audio.src = url;
    function onUnlocked(): void {
      self.unlocked = true;
      URL.revokeObjectURL(url);
    }
    function onRejected(): void {
      URL.revokeObjectURL(url);
    }
    this.audio.play().then(onUnlocked, onRejected);
  }

  play(blockId: string, bytes: Uint8Array, mimeType: string, timings: WordTiming[], rate: number): void {
    this.cancelTick();
    this.audio.pause();
    this.preloaded.delete(blockId);

    this.rate = rate;
    this.currentBlockId = blockId;
    this.timings = timings;
    // Point the element at the new source before revoking the old one, so the old URL never errors.
    const previousUrl = this.currentUrl;
    this.currentUrl = URL.createObjectURL(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: mimeType }));
    this.audio.src = this.currentUrl;
    if (previousUrl !== undefined) {
      URL.revokeObjectURL(previousUrl);
    }
    this.audio.playbackRate = rate;

    const self = this;
    function onStarted(): void {
      self.unlocked = true;
      self.tick();
    }
    function onRejected(reason: unknown): void {
      if (self.currentBlockId !== blockId) {
        return;
      }
      const message = reason instanceof Error ? reason.message : String(reason);
      if (/user gesture|NotAllowed/i.test(message)) {
        self.events.error(blockId, "Click anywhere in the Reader once to allow audio, then press play.");
        return;
      }
      self.events.error(blockId, message);
    }
    this.audio.play().then(onStarted, onRejected);
  }

  /** Keeps the next blocks' bytes ready; playing them is just a source swap on the unlocked element. */
  preload(blockId: string, bytes: Uint8Array, mimeType: string): void {
    this.preloaded.set(blockId, { bytes, mimeType });
    if (this.preloaded.size > 4) {
      const oldest = this.preloaded.keys().next().value;
      if (oldest !== undefined) {
        this.preloaded.delete(oldest);
      }
    }
  }

  pause(): void {
    this.audio.pause();
    this.cancelTick();
  }

  resume(): void {
    if (this.currentBlockId === undefined) {
      return;
    }
    void this.audio.play().then(this.tick);
  }

  stop(): void {
    this.cancelTick();
    this.audio.pause();
    const blockId = this.currentBlockId;
    this.currentBlockId = undefined;
    this.releaseUrl();
    if (blockId !== undefined) {
      this.events.word(blockId, undefined);
    }
  }

  setRate(rate: number): void {
    this.rate = rate;
    this.audio.playbackRate = rate;
  }

  get playbackRate(): number {
    return this.rate;
  }

  private onEnded(): void {
    const blockId = this.currentBlockId;
    if (blockId === undefined) {
      return;
    }
    this.cancelTick();
    this.events.word(blockId, undefined);
    this.events.ended(blockId);
  }

  private onError(): void {
    const blockId = this.currentBlockId;
    if (blockId === undefined) {
      return;
    }
    this.cancelTick();
    this.events.error(blockId, describeMediaError(this.audio));
  }

  /** Reports the word being spoken (used by word highlighting in Sprint 2). */
  private tick(): void {
    const blockId = this.currentBlockId;
    if (blockId === undefined || this.audio.paused) {
      return;
    }
    this.events.word(blockId, findTiming(this.timings, this.audio.currentTime * 1000));
    this.frame = requestAnimationFrame(this.tick);
  }

  private cancelTick(): void {
    if (this.frame !== 0) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
    }
  }

  private releaseUrl(): void {
    if (this.currentUrl !== undefined) {
      URL.revokeObjectURL(this.currentUrl);
      this.currentUrl = undefined;
    }
  }
}

/** 50 ms of 8 kHz mono 16-bit silence as a WAV file. */
function silentWav(): ArrayBuffer {
  const samples = 400;
  const buffer = new ArrayBuffer(44 + samples * 2);
  const view = new DataView(buffer);
  writeAscii(view, 0, "RIFF");
  view.setUint32(4, 36 + samples * 2, true);
  writeAscii(view, 8, "WAVE");
  writeAscii(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 8000, true);
  view.setUint32(28, 16000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, "data");
  view.setUint32(40, samples * 2, true);
  return buffer;
}

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let index = 0; index < text.length; index++) {
    view.setUint8(offset + index, text.charCodeAt(index));
  }
}

/** Binary search for the timing that contains `ms`, or the last one that started before it. */
export function findTiming(timings: WordTiming[], ms: number): WordTiming | undefined {
  let low = 0;
  let high = timings.length - 1;
  let found: WordTiming | undefined;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (timings[middle].startMs <= ms) {
      found = timings[middle];
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return found;
}

function describeMediaError(audio: HTMLAudioElement): string {
  const error = audio.error;
  if (error === null) {
    return "Unknown audio error.";
  }
  const names: Record<number, string> = {
    1: "Playback aborted.",
    2: "Network error loading audio.",
    3: "Audio could not be decoded.",
    4: "Audio format not supported."
  };
  return names[error.code] ?? "Audio error " + error.code + ".";
}
