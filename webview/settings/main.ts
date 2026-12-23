import "./settings.css";
import type { HostToSettings } from "../../src/ui/messages";
import type { VoiceInfo } from "../../src/tts/TtsProvider";

const vscode = acquireVsCodeApi();
const root = document.getElementById("settings-root") as HTMLElement;

interface Field {
  /** Config key relative to "readAloud". */
  configKey: string;
  /** Path in ReadAloudSettings, e.g. "budget.dailyBudget". */
  valuePath: string;
  label: string;
  kind: "text" | "number" | "boolean" | "select";
  options?: string[];
}

interface Section {
  title: string;
  fields: Field[];
}

const SECTIONS: Section[] = [
  {
    title: "Voice",
    fields: [
      { configKey: "edge.voice", valuePath: "edgeVoice", label: "Default voice (Microsoft Edge)", kind: "select", options: [] },
      { configKey: "speed", valuePath: "speed", label: "Default speed", kind: "number" },
      { configKey: "highlight", valuePath: "highlight", label: "Highlight", kind: "select", options: ["word", "sentence", "none"] }
    ]
  },
  {
    title: "ElevenLabs",
    fields: [
      { configKey: "elevenLabs.voiceId", valuePath: "elevenLabsVoiceId", label: "Voice ID", kind: "text" },
      { configKey: "elevenLabs.modelId", valuePath: "elevenLabsModelId", label: "Model ID", kind: "text" },
      { configKey: "elevenLabs.afterBlock", valuePath: "elevenLabsAfterBlock", label: "After an ElevenLabs block", kind: "select", options: ["continueFree", "stop"] },
      { configKey: "elevenLabs.readCode", valuePath: "elevenLabsReadCode", label: "Allow ElevenLabs to read code", kind: "boolean" },
      { configKey: "elevenLabs.confirmThreshold", valuePath: "budget.confirmThreshold", label: "Confirm above (chars)", kind: "number" },
      { configKey: "elevenLabs.perRequestCap", valuePath: "budget.perRequestCap", label: "Per-request cap (chars)", kind: "number" },
      { configKey: "elevenLabs.dailyBudget", valuePath: "budget.dailyBudget", label: "Daily budget (chars)", kind: "number" },
      { configKey: "elevenLabs.monthlyBudget", valuePath: "budget.monthlyBudget", label: "Monthly budget (chars)", kind: "number" }
    ]
  },
  {
    title: "Reading",
    fields: [
      { configKey: "autoOpenReader", valuePath: "autoOpenReader", label: "Auto-open Reader for Markdown", kind: "boolean" },
      { configKey: "code.defaultLevel", valuePath: "codeDefaultLevel", label: "Code block default", kind: "select", options: ["summary", "signatures", "full", "skip"] },
      { configKey: "code.otherLanguages", valuePath: "codeOtherLanguages", label: "Other languages", kind: "select", options: ["announce", "silent"] }
    ]
  },
  {
    title: "Cache",
    fields: [{ configKey: "cache.maxSizeMB", valuePath: "cacheMaxSizeMB", label: "Free-voice cache size (MB)", kind: "number" }]
  }
];

const inputs = new Map<string, HTMLInputElement | HTMLSelectElement>();
let keyStatus: HTMLElement | undefined;
/** Each sidebar view shows one section; VS Code draws the collapsible header. */
const sectionTitle = root.getAttribute("data-section") ?? "Voice";

render();
window.addEventListener("message", onHostMessage);
vscode.postMessage({ type: "ready" });

function render(): void {
  for (const section of SECTIONS) {
    if (section.title !== sectionTitle) {
      continue;
    }
    if (section.title === "ElevenLabs") {
      root.appendChild(buildKeyRow());
    }
    for (const field of section.fields) {
      root.appendChild(buildRow(field));
    }
  }
}

/** Write-only key field: shows "Key saved" or "No key", never the value. */
function buildKeyRow(): HTMLElement {
  const row = document.createElement("div");
  row.className = "row";
  const label = document.createElement("label");
  label.textContent = "API key";
  label.htmlFor = "eleven-key";
  const input = document.createElement("input");
  input.id = "eleven-key";
  input.type = "password";
  input.autocomplete = "off";
  input.placeholder = "Paste key, then Save";
  const save = document.createElement("button");
  save.textContent = "Save";
  save.addEventListener("click", onSave);
  keyStatus = document.createElement("span");
  keyStatus.className = "hint";
  row.appendChild(label);
  row.appendChild(input);
  row.appendChild(save);
  row.appendChild(keyStatus);

  function onSave(): void {
    vscode.postMessage({ type: "setElevenLabsKey", value: input.value });
    input.value = "";
  }
  return row;
}

function buildRow(field: Field): HTMLElement {
  const row = document.createElement("div");
  row.className = field.kind === "boolean" ? "row check" : "row";
  const id = "f-" + field.configKey.replace(/\./g, "-");
  const label = document.createElement("label");
  label.textContent = field.label;
  label.htmlFor = id;

  let input: HTMLInputElement | HTMLSelectElement;
  if (field.kind === "select") {
    const select = document.createElement("select");
    for (const value of field.options ?? []) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = value;
      select.appendChild(option);
    }
    input = select;
  } else {
    const box = document.createElement("input");
    box.type = field.kind === "boolean" ? "checkbox" : field.kind === "number" ? "number" : "text";
    input = box;
  }
  input.id = id;
  input.addEventListener("change", onChange);
  inputs.set(field.valuePath, input);

  if (field.kind === "boolean") {
    row.appendChild(input);
    row.appendChild(label);
  } else {
    row.appendChild(label);
    row.appendChild(input);
  }

  function onChange(): void {
    vscode.postMessage({ type: "update", key: field.configKey, value: readValue(field, input) });
  }
  return row;
}

function readValue(field: Field, input: HTMLInputElement | HTMLSelectElement): unknown {
  if (field.kind === "boolean") {
    return (input as HTMLInputElement).checked;
  }
  if (field.kind === "number") {
    return Number(input.value);
  }
  return input.value;
}

function getPath(values: Record<string, unknown>, path: string): unknown {
  let current: unknown = values;
  for (const part of path.split(".")) {
    if (current === null || typeof current !== "object") {
      return undefined;
    }
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

let currentEdgeVoice = "";

/** Fills the voice dropdown, grouped by language. Keeps the saved voice selectable even if it's not listed. */
function fillVoices(voices: VoiceInfo[], error: string | undefined): void {
  const select = inputs.get("edgeVoice") as HTMLSelectElement | undefined;
  if (select === undefined) {
    return;
  }
  select.innerHTML = "";
  if (voices.length === 0) {
    const option = document.createElement("option");
    option.value = currentEdgeVoice;
    option.textContent = currentEdgeVoice + (error !== undefined ? " (voice list unavailable)" : "");
    select.appendChild(option);
    select.value = currentEdgeVoice;
    return;
  }
  let found = false;
  let group: HTMLOptGroupElement | undefined;
  for (const voice of voices) {
    if (group === undefined || group.label !== voice.localeName) {
      group = document.createElement("optgroup");
      group.label = voice.localeName;
      select.appendChild(group);
    }
    const option = document.createElement("option");
    option.value = voice.id;
    option.textContent = voice.name + " (" + voice.gender + ", " + voice.locale + ")";
    group.appendChild(option);
    if (voice.id === currentEdgeVoice) {
      found = true;
    }
  }
  if (!found && currentEdgeVoice.length > 0) {
    const option = document.createElement("option");
    option.value = currentEdgeVoice;
    option.textContent = currentEdgeVoice + " (not in current list)";
    select.insertBefore(option, select.firstChild);
  }
  select.value = currentEdgeVoice;
}

function onHostMessage(event: MessageEvent<HostToSettings>): void {
  const message = event.data;
  if (message.type === "voices") {
    fillVoices(message.edge, message.error);
    return;
  }
  const savedVoice = getPath(message.values, "edgeVoice");
  if (typeof savedVoice === "string") {
    currentEdgeVoice = savedVoice;
    const select = inputs.get("edgeVoice") as HTMLSelectElement | undefined;
    if (select !== undefined && select.options.length === 0) {
      fillVoices([], undefined);
    }
  }
  if (keyStatus !== undefined) {
    keyStatus.textContent = message.hasElevenLabsKey ? "Key saved" : "No key";
  }
  for (const section of SECTIONS) {
    for (const field of section.fields) {
      const input = inputs.get(field.valuePath);
      const value = getPath(message.values, field.valuePath);
      if (input === undefined || value === undefined) {
        continue;
      }
      if (field.kind === "boolean") {
        (input as HTMLInputElement).checked = value === true;
      } else {
        input.value = String(value);
      }
    }
  }
}
