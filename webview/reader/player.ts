import type { WordTiming } from "../../src/tts/TtsProvider";

export interface PlayerEvents {
  ended(blockId: string): void;
  error(blockId: string, message: string): void;
  word(blockId: string, timing: WordTiming | undefined): void;
}

/**
 * Plays block audio with <audio> elements. Preloaded blocks get their own element so the next block
 * starts without a network or decode gap. Speed uses playbackRate (pitch preserved), never re-synthesis.
 */
export class Player {
  private current: HTMLAudioElement | undefined;
  private currentBlockId: string | undefined;
  private timings: WordTiming[] = [];
  private rate = 1;
  private frame = 0;
  private readonly preloaded = new Map<string, HTMLAudioElement>();

  constructor(private readonly events: PlayerEvents) {
    this.tick = this.tick.bind(this);
  }

  play(blockId: string, audioUri: string, timings: WordTiming[], rate: number): void {
    this.stop();
    this.rate = rate;
    const candidate = this.preloaded.get(blockId);
    const audio: HTMLAudioElement = candidate !== undefined && candidate.src === audioUri ? candidate : new Audio(audioUri);
    this.preloaded.delete(blockId);
    audio.playbackRate = rate;
    audio.preservesPitch = true;
    this.current = audio;
    this.currentBlockId = blockId;
    this.timings = timings;

    const self = this;
    function onEnded(): void {
      if (self.current === audio) {
        self.cancelTick();
        self.events.word(blockId, undefined);
        self.events.ended(blockId);
      }
    }
    function onError(): void {
      if (self.current === audio) {
        self.cancelTick();
        self.events.error(blockId, describeMediaError(audio));
      }
    }
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);
    audio.play().then(this.tick, onPlayRejected);

    function onPlayRejected(reason: unknown): void {
      if (self.current === audio) {
        self.events.error(blockId, reason instanceof Error ? reason.message : String(reason));
      }
    }
  }

  preload(blockId: string, audioUri: string): void {
    if (this.preloaded.has(blockId)) {
      return;
    }
    const audio = new Audio();
    audio.preload = "auto";
    audio.src = audioUri;
    this.preloaded.set(blockId, audio);
    // Keep memory bounded: only the most recent few preloads are kept.
    if (this.preloaded.size > 4) {
      const oldest = this.preloaded.keys().next().value;
      if (oldest !== undefined) {
        this.preloaded.delete(oldest);
      }
    }
  }

  pause(): void {
    this.current?.pause();
    this.cancelTick();
  }

  resume(): void {
    if (this.current === undefined) {
      return;
    }
    void this.current.play().then(this.tick);
  }

  stop(): void {
    this.cancelTick();
    if (this.current !== undefined) {
      this.current.pause();
      const blockId = this.currentBlockId;
      this.current = undefined;
      this.currentBlockId = undefined;
      if (blockId !== undefined) {
        this.events.word(blockId, undefined);
      }
    }
  }

  setRate(rate: number): void {
    this.rate = rate;
    if (this.current !== undefined) {
      this.current.playbackRate = rate;
    }
  }

  get playbackRate(): number {
    return this.rate;
  }

  /** Reports the word being spoken (used by word highlighting in Sprint 2). */
  private tick(): void {
    const audio = this.current;
    const blockId = this.currentBlockId;
    if (audio === undefined || blockId === undefined || audio.paused) {
      return;
    }
    this.events.word(blockId, findTiming(this.timings, audio.currentTime * 1000));
    this.frame = requestAnimationFrame(this.tick);
  }

  private cancelTick(): void {
    if (this.frame !== 0) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
    }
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
