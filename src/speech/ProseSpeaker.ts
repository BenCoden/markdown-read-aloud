import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import type { Root, RootContent, PhrasingContent, Table } from "mdast";
import { speakIdentifier } from "./Names";
import { applyPronunciation } from "./Pronunciation";

/**
 * Converts a prose Markdown block (heading, paragraph, list item, blockquote, table) to spoken text
 * (requirements E4-1, E4-2, E4-3). Links read their text only; bare URLs become "link"; images read alt text.
 */
export function speakProse(sourceText: string, pronunciation: Record<string, string>): string {
  const tree = unified().use(remarkParse).use(remarkGfm).parse(stripListMarker(sourceText)) as Root;
  const parts: string[] = [];
  for (const node of tree.children) {
    speakNode(node, pronunciation, parts);
  }
  return tidy(parts.join(" "));
}

/** Tables are announced, not read (row-by-row reading is E4-4, P2). */
export function announceTable(table: Table): string {
  const rows = table.children.length;
  const columns = rows > 0 ? table.children[0].children.length : 0;
  return "Table, " + plural(rows, "row") + ", " + plural(columns, "column") + ".";
}

export function plural(count: number, word: string): string {
  return count + " " + word + (count === 1 ? "" : "s");
}

function speakNode(node: RootContent, pronunciation: Record<string, string>, parts: string[]): void {
  switch (node.type) {
    case "heading":
    case "paragraph": {
      parts.push(endSentence(speakInline(node.children, pronunciation)));
      return;
    }
    case "blockquote":
    case "list":
    case "listItem": {
      for (const child of node.children) {
        speakNode(child, pronunciation, parts);
      }
      return;
    }
    case "table":
      parts.push(announceTable(node));
      return;
    case "thematicBreak":
    case "html":
    case "code":
    case "definition":
      return;
    default:
      return;
  }
}

function speakInline(nodes: PhrasingContent[], pronunciation: Record<string, string>): string {
  const parts: string[] = [];
  for (const node of nodes) {
    parts.push(speakPhrasing(node, pronunciation));
  }
  return parts.join("");
}

function speakPhrasing(node: PhrasingContent, pronunciation: Record<string, string>): string {
  switch (node.type) {
    case "text":
      return applyPronunciation(replaceSymbols(node.value), pronunciation);
    case "emphasis":
    case "strong":
    case "delete":
      return speakInline(node.children, pronunciation);
    case "inlineCode":
      return speakInlineCode(node.value, pronunciation);
    case "link": {
      const text = speakInline(node.children, pronunciation).trim();
      if (text.length === 0 || looksLikeUrl(text) || text === node.url) {
        return "link";
      }
      return text;
    }
    case "linkReference":
      return speakInline(node.children, pronunciation);
    case "image":
    case "imageReference":
      return applyPronunciation(node.alt ?? "", pronunciation);
    case "break":
      return " ";
    case "html":
    case "footnoteReference":
      return "";
    default:
      return "";
  }
}

/**
 * Inline code: identifiers and dotted names are spoken as words (`OrderService.GetById` -> "Order Service Get By I D");
 * anything else has its symbols dropped.
 */
export function speakInlineCode(code: string, pronunciation: Record<string, string>): string {
  const trimmed = code.trim();
  const whole = pronunciation[trimmed];
  if (whole !== undefined) {
    return whole;
  }
  if (/^[A-Za-z_@][\w.]*(\(\))?$/.test(trimmed)) {
    const words: string[] = [];
    for (const piece of trimmed.replace(/\(\)$/, "").split(".")) {
      if (piece.length > 0) {
        words.push(speakIdentifier(piece, pronunciation));
      }
    }
    return words.join(" ");
  }
  const tokens = trimmed.match(/[A-Za-z_][\w]*|\d+(\.\d+)?/g);
  if (tokens === null) {
    return "";
  }
  const spoken: string[] = [];
  for (const token of tokens) {
    spoken.push(/^\d/.test(token) ? token : speakIdentifier(token, pronunciation));
  }
  return spoken.join(" ");
}

/** Symbols that voices read badly in prose. */
function replaceSymbols(text: string): string {
  return text
    .replace(/\s*->\s*|\s*→\s*/g, " to ")
    .replace(/\s*=>\s*/g, " gives ")
    .replace(/\s+&\s+/g, " and ")
    .replace(/(\d)\s*[–-]\s*(\d)/g, "$1 to $2")
    .replace(/\s+[—–]\s+/g, ", ");
}

function stripListMarker(text: string): string {
  return text.replace(/^\s*\[[ xX]\]\s+/, "");
}

function looksLikeUrl(text: string): boolean {
  return /^(https?:\/\/|www\.)\S+$/i.test(text);
}

function endSentence(text: string): string {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return "";
  }
  return /[.!?:;]$/.test(trimmed) ? trimmed : trimmed + ".";
}

function tidy(text: string): string {
  return text.replace(/\s+/g, " ").replace(/\s+([.,!?:;])/g, "$1").trim();
}
