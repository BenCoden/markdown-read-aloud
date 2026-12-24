import type { BlockKind, CodeLanguage } from "../markdown/types";
import type { ReadLevel } from "../speech/types";
import type { VoiceInfo, WordTiming } from "../tts/TtsProvider";

export interface BlockSummary {
  id: string;
  kind: BlockKind;
  language?: CodeLanguage;
  fenceInfo?: string;
  lineCount?: number;
}

export type PlaybackStatus = "idle" | "loading" | "playing" | "paused";

/** Host -> Reader (requirements section 9.6). */
export type HostToReader =
  | { type: "render"; title: string; html: string; blocks: BlockSummary[] }
  | { type: "state"; status: PlaybackStatus; blockId?: string; provider: string }
  | { type: "play"; blockId: string; audio: Uint8Array; mimeType: string; timings: WordTiming[]; rate: number }
  | { type: "preload"; blockId: string; audio: Uint8Array; mimeType: string }
  | { type: "player"; action: "pause" | "resume" | "stop" }
  | { type: "rate"; rate: number }
  | { type: "error"; message: string };

/** Reader -> Host. */
export type ReaderToHost =
  | { type: "ready" }
  | { type: "clickBlock"; blockId: string; level?: ReadLevel; forceElevenLabs: boolean; singleBlock: boolean }
  | { type: "control"; action: "pause" | "resume" | "stop" | "next" | "previous" }
  | { type: "setRate"; rate: number }
  | { type: "copyBlock"; blockId: string }
  | { type: "ended"; blockId: string }
  | { type: "playbackError"; blockId: string; message: string };

/** Settings sidebar <-> host. */
export type HostToSettings =
  | {
      type: "settings";
      values: Record<string, unknown>;
      hasElevenLabsKey: boolean;
      /** The user's own pronunciation entries, exactly as saved ("" = built-in turned off). */
      userPronunciation: Record<string, string>;
      /** The list that ships with the extension. */
      builtInPronunciation: Record<string, string>;
    }
  | { type: "voices"; edge: VoiceInfo[]; error?: string };

export type SettingsToHost =
  | { type: "ready" }
  | { type: "update"; key: string; value: unknown }
  | { type: "setElevenLabsKey"; value: string }
  /** spoken undefined removes the user's entry; "" turns a built-in entry off. */
  | { type: "setPronunciation"; word: string; spoken?: string }
  | { type: "testPronunciation"; word: string };
