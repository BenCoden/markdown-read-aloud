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

/** True when a webview tab is Claude Code's plan review panel. */
export function isClaudePlanViewType(viewType: string): boolean {
  return viewType.endsWith("claudePlanPreview");
}

/** First Markdown heading in a document, without the leading #s. */
export function firstHeading(markdown: string): string | undefined {
  const lines = markdown.split(/\r?\n/, 40);
  for (const line of lines) {
    const match = /^#{1,6}\s+(.+?)\s*#*\s*$/.exec(line);
    if (match !== null) {
      return match[1];
    }
  }
  return undefined;
}

/**
 * True when a Claude plan tab label belongs to a plan with this heading.
 * Claude Code cuts the title to 30 characters and ends it with "…".
 */
export function planLabelMatches(label: string, heading: string): boolean {
  const cleanLabel = collapse(label);
  const cleanHeading = collapse(heading);
  if (cleanLabel.endsWith("…")) {
    return cleanHeading.startsWith(cleanLabel.slice(0, -1).trimEnd());
  }
  return cleanHeading === cleanLabel;
}

export interface PlanCandidate {
  readonly heading: string | undefined;
  readonly modified: number;
}

/** The newest plan whose heading matches the tab label, or else the newest plan. */
export function pickPlan<T extends PlanCandidate>(label: string, plans: readonly T[]): T | undefined {
  let newestMatch: T | undefined;
  let newest: T | undefined;
  for (const plan of plans) {
    if (newest === undefined || plan.modified > newest.modified) {
      newest = plan;
    }
    if (plan.heading !== undefined && planLabelMatches(label, plan.heading)) {
      if (newestMatch === undefined || plan.modified > newestMatch.modified) {
        newestMatch = plan;
      }
    }
  }
  return newestMatch ?? newest;
}

function collapse(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}
