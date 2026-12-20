export type BlockKind = "heading" | "paragraph" | "listItem" | "blockquote" | "table" | "code";
export type CodeLanguage = "csharp" | "xml" | "other";

/** One clickable, readable unit of a Markdown document. */
export interface BlockModel {
  /** Stable ID: hash of kind and normalized source text, plus an occurrence index. */
  id: string;
  kind: BlockKind;
  /** Raw Markdown source of the block. */
  sourceText: string;
  /** Offset of the block in the whole document. */
  sourceStart: number;
  /** Code blocks only. */
  language?: CodeLanguage;
  /** Fence info string as written, for example "csharp" or "python". Code blocks only. */
  fenceInfo?: string;
  /** Code blocks only: the code without fences. */
  code?: string;
  lineCount?: number;
  /** Heading level 1-6. Headings only. */
  depth?: number;
}
