import type { WordTiming } from "./TtsProvider";

/** One WordBoundary item from the Edge metadata stream. Offset and Duration are 100-ns ticks. */
export interface EdgeWordBoundary {
  Offset: number;
  Duration: number;
  text: { Text: string; Length: number };
}

const TICKS_PER_MS = 10000;

/**
 * Edge boundaries carry the word but not its position in the input, so words are located by searching
 * forward through the spoken text. Words that can't be found (the voice expanded "5" to "five") get no timing.
 */
export function mapEdgeBoundaries(spokenText: string, boundaries: EdgeWordBoundary[]): WordTiming[] {
  const timings: WordTiming[] = [];
  const lower = spokenText.toLowerCase();
  let cursor = 0;

  for (const boundary of boundaries) {
    const word = boundary.text.Text;
    if (word.length === 0) {
      continue;
    }
    const index = lower.indexOf(word.toLowerCase(), cursor);
    if (index < 0) {
      continue;
    }
    const startMs = Math.round(boundary.Offset / TICKS_PER_MS);
    const endMs = Math.round((boundary.Offset + boundary.Duration) / TICKS_PER_MS);
    timings.push({ spokenStart: index, spokenEnd: index + word.length, startMs, endMs });
    cursor = index + word.length;
  }
  return timings;
}

/** Pulls WordBoundary items out of one metadata-stream chunk: {"Metadata":[{"Type":"WordBoundary","Data":{...}}]}. */
export function parseEdgeMetadataChunk(chunk: string): EdgeWordBoundary[] {
  const result: EdgeWordBoundary[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(chunk);
  } catch {
    return result;
  }
  const metadata = (parsed as { Metadata?: unknown }).Metadata;
  if (!Array.isArray(metadata)) {
    return result;
  }
  for (const item of metadata) {
    const entry = item as { Type?: string; Data?: EdgeWordBoundary };
    if (entry.Type === "WordBoundary" && entry.Data !== undefined && entry.Data.text !== undefined) {
      result.push(entry.Data);
    }
  }
  return result;
}

/** SSML-safe text. msedge-tts inserts input into SSML as-is. */
export function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
