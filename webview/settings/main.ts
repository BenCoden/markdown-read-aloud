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
  if (sectionTitle === "Pronunciation") {
    buildPronunciation();
    return;
  }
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
  if (sectionTitle === "Pronunciation") {
    fillPronunciation(message.userPronunciation, message.builtInPronunciation);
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

// ---------------------------------------------------------------------------------------------
// Pronunciation section: the user's words (add, edit, test, remove) and the built-in list.

let userList: HTMLElement | undefined;
let builtInList: HTMLElement | undefined;
let builtInSummary: HTMLElement | undefined;
let wordInput: HTMLInputElement | undefined;
let spokenInput: HTMLInputElement | undefined;
let filterInput: HTMLInputElement | undefined;
let lastUser: Record<string, string> = {};
let lastBuiltIn: Record<string, string> = {};

function buildPronunciation(): void {
  const intro = document.createElement("p");
  intro.className = "hint";
  intro.textContent = "Whole words, case-sensitive. Spell letters with spaces (S Q L) and split syllables with hyphens (jay-son). Your words are saved in your VS Code settings only.";
  root.appendChild(intro);

  const add = document.createElement("div");
  add.className = "pron-add";
  wordInput = document.createElement("input");
  wordInput.type = "text";
  wordInput.placeholder = "Word";
  wordInput.setAttribute("aria-label", "Word");
  spokenInput = document.createElement("input");
  spokenInput.type = "text";
  spokenInput.placeholder = "Sounds like";
  spokenInput.setAttribute("aria-label", "Sounds like");
  const addButton = document.createElement("button");
  addButton.textContent = "Add";
  addButton.addEventListener("click", onAdd);
  spokenInput.addEventListener("keydown", onAddKey);
  wordInput.addEventListener("keydown", onAddKey);
  add.appendChild(wordInput);
  add.appendChild(spokenInput);
  add.appendChild(addButton);
  root.appendChild(add);

  const yours = document.createElement("h3");
  yours.textContent = "Your words";
  root.appendChild(yours);
  userList = document.createElement("div");
  userList.className = "pron-list";
  root.appendChild(userList);

  const details = document.createElement("details");
  details.className = "pron-builtin";
  builtInSummary = document.createElement("summary");
  builtInSummary.textContent = "Built-in list";
  details.appendChild(builtInSummary);
  filterInput = document.createElement("input");
  filterInput.type = "text";
  filterInput.placeholder = "Filter";
  filterInput.setAttribute("aria-label", "Filter built-in list");
  filterInput.addEventListener("input", onFilter);
  details.appendChild(filterInput);
  builtInList = document.createElement("div");
  builtInList.className = "pron-list";
  details.appendChild(builtInList);
  root.appendChild(details);
}

function onAddKey(event: KeyboardEvent): void {
  if (event.key === "Enter") {
    onAdd();
  }
}

function onAdd(): void {
  if (wordInput === undefined || spokenInput === undefined) {
    return;
  }
  const word = wordInput.value.trim();
  const spoken = spokenInput.value.trim();
  if (word.length === 0 || spoken.length === 0) {
    (word.length === 0 ? wordInput : spokenInput).focus();
    return;
  }
  vscode.postMessage({ type: "setPronunciation", word, spoken });
  vscode.postMessage({ type: "testPronunciation", word });
  wordInput.value = "";
  spokenInput.value = "";
  wordInput.focus();
}

function onFilter(): void {
  fillBuiltIn();
}

function fillPronunciation(user: Record<string, string>, builtIn: Record<string, string>): void {
  lastUser = user;
  lastBuiltIn = builtIn;
  fillUser();
  fillBuiltIn();
}

function fillUser(): void {
  if (userList === undefined) {
    return;
  }
  userList.innerHTML = "";
  const words = Object.keys(lastUser).filter(isUserWord).sort(byName);
  if (words.length === 0) {
    const empty = document.createElement("p");
    empty.className = "hint";
    empty.textContent = "None yet. Add a word above, or select one in a Markdown file and choose Fix Pronunciation.";
    userList.appendChild(empty);
    return;
  }
  for (const word of words) {
    const note = lastBuiltIn[word] !== undefined ? "replaces built-in" : undefined;
    userList.appendChild(buildEntry(word, lastUser[word], note, false));
  }
}

function isUserWord(word: string): boolean {
  return typeof lastUser[word] === "string" && lastUser[word].length > 0;
}

function fillBuiltIn(): void {
  if (builtInList === undefined || builtInSummary === undefined) {
    return;
  }
  builtInList.innerHTML = "";
  const filter = (filterInput?.value ?? "").trim().toLowerCase();
  const words = Object.keys(lastBuiltIn).sort(byName);
  builtInSummary.textContent = "Built-in list (" + words.length + ")";
  for (const word of words) {
    const spoken = lastBuiltIn[word];
    if (filter.length > 0 && !word.toLowerCase().includes(filter) && !spoken.toLowerCase().includes(filter)) {
      continue;
    }
    const override = lastUser[word];
    const off = override === "";
    const note = off ? "off" : override !== undefined ? "replaced by yours" : undefined;
    builtInList.appendChild(buildEntry(word, spoken, note, true));
  }
}

function byName(a: string, b: string): number {
  return a.toLowerCase().localeCompare(b.toLowerCase());
}

/** One row: word, how it sounds, and actions. Built-in rows toggle on/off; user rows edit and remove. */
function buildEntry(word: string, spoken: string, note: string | undefined, builtIn: boolean): HTMLElement {
  const row = document.createElement("div");
  row.className = "pron-entry" + (note === "off" || note === "replaced by yours" ? " muted" : "");
  const text = document.createElement("div");
  text.className = "pron-text";
  const w = document.createElement("span");
  w.className = "pron-word";
  w.textContent = word;
  const arrow = document.createElement("span");
  arrow.className = "pron-arrow";
  arrow.textContent = " → ";
  const s = document.createElement("span");
  s.textContent = spoken;
  text.appendChild(w);
  text.appendChild(arrow);
  text.appendChild(s);
  if (note !== undefined) {
    const n = document.createElement("span");
    n.className = "hint";
    n.textContent = "  (" + note + ")";
    text.appendChild(n);
  }
  row.appendChild(text);

  const actions = document.createElement("div");
  actions.className = "pron-actions";
  actions.appendChild(iconButton("▶", "Hear " + word, onTest));
  if (builtIn) {
    const off = lastUser[word] === "";
    if (lastUser[word] === undefined) {
      actions.appendChild(iconButton("Edit", "Use your own pronunciation for " + word, onEdit));
    }
    if (lastUser[word] === undefined || off) {
      actions.appendChild(iconButton(off ? "On" : "Off", (off ? "Turn on " : "Turn off ") + word, off ? onTurnOn : onTurnOff));
    }
  } else {
    actions.appendChild(iconButton("Edit", "Edit " + word, onEdit));
    actions.appendChild(iconButton("✕", "Remove " + word, onRemove));
  }
  row.appendChild(actions);

  function onTest(): void {
    vscode.postMessage({ type: "testPronunciation", word });
  }
  function onTurnOff(): void {
    vscode.postMessage({ type: "setPronunciation", word, spoken: "" });
  }
  function onTurnOn(): void {
    vscode.postMessage({ type: "setPronunciation", word });
  }
  function onEdit(): void {
    if (wordInput === undefined || spokenInput === undefined) {
      return;
    }
    wordInput.value = word;
    spokenInput.value = spoken;
    spokenInput.focus();
    spokenInput.select();
  }
  function onRemove(): void {
    vscode.postMessage({ type: "setPronunciation", word });
  }
  return row;
}

function iconButton(label: string, title: string, handler: () => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.className = "pron-button";
  button.textContent = label;
  button.title = title;
  button.setAttribute("aria-label", title);
  button.addEventListener("click", handler);
  return button;
}
