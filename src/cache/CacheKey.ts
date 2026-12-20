import { createHash } from "node:crypto";

export type ProviderId = "edge" | "windows" | "elevenlabs";

export interface CacheKeyInput {
  providerId: ProviderId;
  voiceId: string;
  modelId: string;
  voiceSettings: Record<string, unknown>;
  outputFormat: string;
  spokenText: string;
}

/** NFC, whitespace runs collapsed to one space, trimmed. */
export function normalizeSpokenText(text: string): string {
  return text.normalize("NFC").replace(/\s+/g, " ").trim();
}

/** JSON with object keys sorted, so key order never changes the hash. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    const items: string[] = [];
    for (const item of value) {
      items.push(canonicalJson(item));
    }
    return "[" + items.join(",") + "]";
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  const parts: string[] = [];
  for (const key of keys) {
    parts.push(JSON.stringify(key) + ":" + canonicalJson(record[key]));
  }
  return "{" + parts.join(",") + "}";
}

/**
 * Cache key (requirements section 12.1). Speed is deliberately excluded: it is applied at playback.
 * Source Markdown is excluded too, so the same spoken text from any file or the clipboard is a hit.
 */
export function computeCacheKey(input: CacheKeyInput): string {
  const material = [
    input.providerId,
    input.voiceId,
    input.modelId,
    canonicalJson(input.voiceSettings),
    input.outputFormat,
    normalizeSpokenText(input.spokenText)
  ].join("|");
  return createHash("sha256").update(material).digest("hex");
}
