import type { CodeLanguage } from "./types";

const CSHARP_FENCES = new Set(["csharp", "cs", "c#"]);
const XML_FENCES = new Set(["xml", "xaml", "csproj", "config", "props", "targets", "resx"]);
const CSHARP_HINT = /\b(class|namespace|using|public|private|var|void|return)\b/;

/** Decides which reader handles a code block (requirements section 14). */
export function detectLanguage(fenceInfo: string | undefined, code: string): CodeLanguage {
  const tag = (fenceInfo ?? "").trim().split(/\s+/)[0].toLowerCase();

  if (tag.length > 0) {
    if (CSHARP_FENCES.has(tag)) {
      return "csharp";
    }
    if (XML_FENCES.has(tag)) {
      return "xml";
    }
    return "other";
  }

  const trimmed = code.trimStart();
  if (trimmed.startsWith("<")) {
    return "xml";
  }
  if (CSHARP_HINT.test(code)) {
    return "csharp";
  }
  return "other";
}
