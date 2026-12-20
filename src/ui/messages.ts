import type { BlockKind, CodeLanguage } from "../markdown/types";
import type { ReadLevel } from "../speech/types";

export interface BlockSummary {
  id: string;
  kind: BlockKind;
  language?: CodeLanguage;
  fenceInfo?: string;
  lineCount?: number;
}

export type PlaybackStatus = "idle" | "loading" | "playing" | "paused";

/** Host -> Reader (requirements section 9.6). Audio messages are added in Sprint 1. */
export type HostToReader =
  | { type: "render"; title: string; html: string; blocks: BlockSummary[] }
  | { type: "state"; status: PlaybackStatus; blockId?: string; provider: string }
  | { type: "error"; message: string };

/** Reader -> Host. */
export type ReaderToHost =
  | { type: "ready" }
  | { type: "clickBlock"; blockId: string; level?: ReadLevel; forceElevenLabs: boolean }
  | { type: "control"; action: "pause" | "resume" | "stop" | "next" | "previous" }
  | { type: "setRate"; rate: number };

/** Settings sidebar <-> host. */
export type HostToSettings = {
  type: "settings";
  values: Record<string, unknown>;
  hasElevenLabsKey: boolean;
};

export type SettingsToHost =
  | { type: "ready" }
  | { type: "update"; key: string; value: unknown }
  | { type: "setElevenLabsKey"; value: string };
