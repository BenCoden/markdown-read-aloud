export type ReadLevel = "summary" | "signatures" | "full";

export interface SourceSpan {
  /** Offset in the block's source text. */
  start: number;
  end: number;
}

export interface SpeechSegment {
  /** Spoken words. */
  text: string;
  /** Span in BlockModel.sourceText this segment came from. */
  source: SourceSpan;
  /** 0, 150 (short) or 400 (block end). */
  pauseAfterMs: number;
}

export interface SpeechUnit {
  blockId: string;
  level: ReadLevel;
  segments: SpeechSegment[];
  /** Segments joined; this is what is synthesized and hashed. */
  spokenText: string;
}
