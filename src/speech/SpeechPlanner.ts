import type { BlockModel } from "../markdown/types";
import type { ReadLevel, SpeechUnit } from "./types";
import { plural, speakProse } from "./ProseSpeaker";

export interface PlannerOptions {
  pronunciation: Record<string, string>;
  codeDefaultLevel: "skip" | "summary" | "signatures" | "full";
  codeOtherLanguages: "announce" | "silent";
}

const LANGUAGE_NAMES: Record<string, string> = { csharp: "C#", xml: "XML" };

/**
 * Turns a block into the text that will be synthesized. Returns undefined for blocks that are skipped silently.
 * C# and XML speakers replace the code placeholder in Sprint 2.
 */
export function planBlock(block: BlockModel, options: PlannerOptions, level?: ReadLevel): SpeechUnit | undefined {
  let spokenText: string;
  let unitLevel: ReadLevel = level ?? "full";

  if (block.kind === "code") {
    const text = speakCodePlaceholder(block, options);
    if (text === undefined) {
      return undefined;
    }
    spokenText = text;
    unitLevel = level ?? "summary";
  } else {
    spokenText = speakProse(block.sourceText, options.pronunciation);
  }

  if (spokenText.length === 0) {
    return undefined;
  }
  return {
    blockId: block.id,
    level: unitLevel,
    spokenText,
    segments: [{ text: spokenText, source: { start: 0, end: block.sourceText.length }, pauseAfterMs: 400 }]
  };
}

function speakCodePlaceholder(block: BlockModel, options: PlannerOptions): string | undefined {
  const lines = plural(block.lineCount ?? 0, "line");
  if (block.language === "csharp" || block.language === "xml") {
    if (options.codeDefaultLevel === "skip") {
      return undefined;
    }
    return LANGUAGE_NAMES[block.language] + " code block, " + lines + ".";
  }
  if (options.codeOtherLanguages === "silent") {
    return undefined;
  }
  const name = block.fenceInfo !== undefined && block.fenceInfo.length > 0 ? languageName(block.fenceInfo) : "Untagged";
  return name + " code block, " + lines + ", skipped.";
}

function languageName(fenceInfo: string): string {
  const tag = fenceInfo.trim().split(/\s+/)[0];
  const known: Record<string, string> = {
    js: "JavaScript",
    javascript: "JavaScript",
    ts: "TypeScript",
    typescript: "TypeScript",
    py: "Python",
    python: "Python",
    sql: "SQL",
    json: "JSON",
    sh: "Shell",
    bash: "Bash",
    powershell: "PowerShell",
    ps1: "PowerShell",
    yaml: "YAML",
    yml: "YAML",
    html: "HTML",
    css: "CSS"
  };
  return known[tag.toLowerCase()] ?? tag;
}
