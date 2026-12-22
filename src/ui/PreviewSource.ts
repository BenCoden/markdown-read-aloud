/**
 * Finds the Markdown file behind VS Code's built-in Markdown preview.
 *
 * The preview is a webview, so while it has focus there is no active text
 * editor. The tab label is the only link back to the file:
 * "Preview test.md" for a normal preview, "[Preview] test.md" for a locked one.
 */

const PREVIEW_PREFIXES = ["[Preview] ", "Preview "];

/** Returns the file name shown in a preview tab label, or undefined if the label is not a preview label. */
export function previewFileName(label: string): string | undefined {
  for (const prefix of PREVIEW_PREFIXES) {
    if (label.startsWith(prefix)) {
      const name = label.slice(prefix.length).trim();
      if (name.length > 0) {
        return name;
      }
    }
  }
  return undefined;
}

/** True when a webview tab's view type belongs to the built-in Markdown preview. */
export function isMarkdownPreviewViewType(viewType: string): boolean {
  return viewType.endsWith("markdown.preview");
}

export interface SourceCandidate {
  readonly fileName: string;
  readonly visible: boolean;
}

/**
 * Picks the document a preview most likely shows.
 * Same file name is required. A visible editor wins over a background
 * document, because "Open Preview to the Side" leaves the source visible.
 */
export function pickSource<T extends SourceCandidate>(name: string, candidates: readonly T[]): T | undefined {
  let fallback: T | undefined;
  for (const candidate of candidates) {
    if (candidate.fileName !== name) {
      continue;
    }
    if (candidate.visible) {
      return candidate;
    }
    if (fallback === undefined) {
      fallback = candidate;
    }
  }
  return fallback;
}
