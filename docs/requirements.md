# Markdown Read Aloud for VS Code — Product Requirements

| Field | Value |
|--|--|
| Document type | Product requirements and implementation plan |
| Product | Markdown Read Aloud (working name), VS Code extension |
| Product owner | Ben |
| Audience | Scrum Master (sections 1–8), engineering team (sections 9–17) |
| Platform | VS Code on Windows only |
| Distribution | VS Code Marketplace pre-release (`bencoden.text-to-speech-for-markdown`) from a public GitHub repo |
| Status | Ready for backlog grooming |

---

## Part A — Product Requirements

## 1. Problem

We use Claude heavily, and it writes long Markdown replies with lots of C# and XML code snippets. Reading all of it is slow. We want to listen to selected parts instead, starting from any paragraph with one click, the way NaturalReader works.

Existing read-aloud extensions read code literally ("open brace", "semicolon") or skip it. Raw code read aloud is accurate but hard to follow. This tool has to read C# and XML as plain English.

## 2. Goals

1. Listen to any Markdown file or pasted Claude reply, starting from any block with one click.
2. Read C# and XML code blocks as understandable plain English.
3. Use free Microsoft Edge neural voices by default.
4. Support ElevenLabs as an optional premium voice, with strict controls so no character is ever paid for twice and nothing is generated unless asked for.
5. Feel native to VS Code: a debug-style floating toolbar in the Reader, and a settings sidebar.

## 3. Non-Goals (v1)

- macOS or Linux support
- Any code language other than C# and XML (all others are announced and skipped)
- Reading raw `.cs` or `.xml` files; the input is Markdown only
- Speech-to-text, dictation, or chat-panel integration
- Publishing to Open VSX
- Generating whole documents with ElevenLabs in bulk

## 4. User

A single power user: a .NET engineer on Windows who reads large volumes of AI-generated Markdown that mixes prose, C# and XML. This user is cost-sensitive about paid API usage.

## 5. User Experience Summary

1. The user opens a `.md` file. A Read Aloud icon appears in the editor toolbar.
2. Clicking it opens the Reader panel beside the editor. The Reader shows the rendered Markdown with a floating debug-style toolbar at the top.
3. Clicking any paragraph, heading, list item or code block starts reading there and continues forward.
4. The current word is highlighted and the view auto-scrolls.
5. The user changes voice, speed, ElevenLabs key and budgets from a sidebar panel opened from the Activity Bar.
6. "Read Clipboard" opens the Reader with whatever Markdown is on the clipboard, with no file save needed.

Platform constraint: VS Code extensions cannot float controls over a normal text editor. The debug toolbar is built into VS Code. The floating toolbar therefore lives inside the Reader webview, and the editor itself gets a standard toolbar icon. See the [VS Code editor actions guidelines](https://code.visualstudio.com/api/ux-guidelines/editor-actions) and [webview guidelines](https://code.visualstudio.com/api/ux-guidelines/webviews).

## 6. Epics and User Stories

Priority: P0 = MVP, P1 = v1 release, P2 = nice to have. Size: S / M / L / XL.

### Epic E1 — Reader Panel and Playback

| ID | Story | Pri | Size |
|--|--|--|--|
| E1-1 | As a user, I can open a Reader panel beside my Markdown file that shows it rendered. | P0 | M |
| E1-2 | As a user, I can click any block to start reading from that block, and reading continues through the following blocks. | P0 | L |
| E1-3 | As a user, I can play, pause, resume and stop. | P0 | M |
| E1-4 | As a user, I can jump to the previous or next block. | P0 | S |
| E1-5 | As a user, I see the current word highlighted (sentence highlight as a fallback) and the view auto-scrolls. | P1 | L |
| E1-6 | As a user, I can change speed from 0.5× to 2.5× without regenerating audio. | P0 | S |
| E1-7 | As a user, the Reader updates when the source `.md` file changes, keeping my position if that block still exists. | P1 | M |
| E1-8 | As a user, I can run "Read Clipboard" to open the Reader with clipboard Markdown. | P0 | S |
| E1-9 | As a user, I can run "Read Selection" from the Markdown editor. | P1 | S |

Acceptance criteria:

- E1-2: Given a rendered document, when I click a paragraph, then audio for that paragraph starts within 1.5 s (Edge voice, cold cache) and the next block plays without a gap of more than 300 ms.
- E1-3: Pause keeps the exact position. Resume continues from that position. Play after Stop continues from the block you stopped on; Play before anything was read, or after reading finished, starts at the top. (Changed in 0.1.5 at the product owner's request.)
- E1-6: A speed change applies to the playing audio immediately and makes no new API call.
- E1-7: Editing a block invalidates only that block's queued audio.

### Epic E2 — Toolbar and Entry Points

| ID | Story | Pri | Size |
|--|--|--|--|
| E2-1 | As a user, I see a Read Aloud icon in the editor toolbar only when a Markdown file is active. | P0 | S |
| E2-2 | As a user, I get a floating, draggable, debug-style toolbar at the top of the Reader: play/pause, stop, previous, next, speed, and a voice toggle (Edge/ElevenLabs). | P0 | M |
| E2-3 | As a user, the toolbar collapses to a small pill when idle. | P2 | S |
| E2-4 | As a user, I see a status bar item with the current voice, play state and ElevenLabs characters remaining. | P1 | S |
| E2-5 | As a user, I can turn on "auto-open Reader for Markdown files" (off by default). | P1 | S |
| E2-6 | As a user, I have keyboard shortcuts: Space for play/pause and Left/Right for previous/next block (in the Reader), plus a global "Read Aloud: Toggle" command. | P1 | S |

### Epic E3 — Settings Sidebar

| ID | Story | Pri | Size |
|--|--|--|--|
| E3-1 | As a user, I open a Read Aloud sidebar from an Activity Bar icon. | P0 | M |
| E3-2 | As a user, I pick a provider (Edge, Windows offline, ElevenLabs) and a voice from a dropdown, and can preview the voice. | P0 | M |
| E3-3 | As a user, I set a default speed and highlight mode (word, sentence or none). | P1 | S |
| E3-4 | As a user, I enter my ElevenLabs API key in a masked field. It is stored encrypted and never written to settings.json. | P0 | S |
| E3-5 | As a user, I set ElevenLabs model, confirm threshold, per-request cap and daily/monthly budgets. | P0 | M |
| E3-6 | As a user, I see ElevenLabs usage (used, remaining, reset date) and a local usage log. | P1 | M |
| E3-7 | As a user, I configure code reading (section 10.4) and edit a pronunciation dictionary. | P1 | M |
| E3-8 | As a user, I see the cache size and can clear the Edge cache or all cache (clearing all asks for confirmation). | P1 | S |

### Epic E4 — Markdown Prose Processing

| ID | Story | Pri | Size |
|--|--|--|--|
| E4-1 | Headings, paragraphs, lists, block quotes and tables are converted to natural spoken text. | P0 | M |
| E4-2 | Links read their text only; bare URLs are spoken as "link". Images read their alt text or are skipped. | P0 | S |
| E4-3 | Inline `code` is spoken using the C# naming rules (PascalCase split, pronunciation dictionary). | P1 | S |
| E4-4 | Tables are announced ("Table, 4 rows, 3 columns") and can be read row by row on click. | P2 | M |

### Epic E5 — C# Code Reading

| ID | Story | Pri | Size |
|--|--|--|--|
| E5-1 | C# blocks show as a placeholder ("C# code block, 14 lines") with Summary / Signatures / Full buttons. | P0 | S |
| E5-2 | Summary level: type names, members and counts. | P0 | M |
| E5-3 | Signatures level: each member's signature plus its `<summary>` text. | P1 | M |
| E5-4 | Full level: every statement in plain English, following section 10. | P1 | XL |
| E5-5 | Partial snippets (a lone method, statement or loop) are read correctly. | P0 | M |
| E5-6 | Word highlighting maps to the actual code token being spoken. | P2 | L |

### Epic E6 — XML Code Reading

| ID | Story | Pri | Size |
|--|--|--|--|
| E6-1 | XML blocks (including XAML, csproj and config fences) show a placeholder with Summary / Full buttons. | P0 | S |
| E6-2 | Summary level: root element, child element names and counts. | P1 | S |
| E6-3 | Full level: follows section 11. | P1 | L |
| E6-4 | Malformed or fragment XML still reads with a best effort and never throws. | P0 | S |

### Epic E7 — Free Voice Providers

| ID | Story | Pri | Size |
|--|--|--|--|
| E7-1 | Edge neural voices are the default provider, with word boundaries. | P0 | M |
| E7-2 | Windows built-in offline voices are a fallback provider. | P1 | M |
| E7-3 | If Edge fails, the extension falls back to the Windows voice automatically and shows a single notification per session. | P1 | S |

### Epic E8 — ElevenLabs and Spend Control

| ID | Story | Pri | Size |
|--|--|--|--|
| E8-1 | ElevenLabs is opt-in: per session via the toolbar toggle, or per block via Ctrl+click. | P0 | S |
| E8-2 | Only the clicked block is generated. Read-ahead is 0 by default (configurable to a maximum of 1). | P0 | S |
| E8-3 | After an ElevenLabs block finishes, playback either stops or continues with the free voice (setting). | P0 | S |
| E8-4 | Generated audio is cached permanently and never regenerated for the same spoken text, voice and settings. | P0 | M |
| E8-5 | Duplicate clicks while a request is in flight attach to that request instead of making a new one. | P0 | S |
| E8-6 | Requests over the confirm threshold show a confirm prompt with the character count. | P0 | S |
| E8-7 | Requests that would exceed the per-request cap, daily budget or monthly budget are blocked. | P0 | S |
| E8-8 | Code blocks are never sent to ElevenLabs unless the user enables that. | P0 | S |
| E8-9 | Every call is logged locally (time, characters, voice, cache hit or miss). | P1 | S |
| E8-10 | Remaining quota is fetched from ElevenLabs and shown in the status bar and sidebar. | P1 | S |

Acceptance criteria (spend-critical, all P0):

- E8-4: Given an ElevenLabs block was played once, when I replay it, re-click it, change speed, close and reopen VS Code, or reopen the same text in a different file, then zero ElevenLabs requests are made.
- E8-5: Given a request is in flight, when I click the same block 5 times, then exactly 1 request is made.
- E8-7: Given the daily budget has 200 characters left, when I request a 500-character block, then no request is made and I'm shown a message explaining why.
- E8-8: Given default settings, when ElevenLabs is active and playback reaches a code block, then that block uses the free voice.
- Stopping during an in-flight request still caches the result when it arrives, because it is already billed.

### Epic E9 — Audio Cache

| ID | Story | Pri | Size |
|--|--|--|--|
| E9-1 | All synthesized audio and timings are cached on disk by content hash. | P0 | M |
| E9-2 | The Edge/Windows cache uses LRU eviction with a size cap (default 500 MB). | P1 | S |
| E9-3 | ElevenLabs cache entries are never evicted automatically, only by explicit user action. | P0 | S |

### Epic E10 — Quality and Delivery

| ID | Story | Pri | Size |
|--|--|--|--|
| E10-1 | Golden-file tests for every C# and XML speaking rule. | P0 | L |
| E10-2 | Unit tests for markdown processing, cache, budget guard and request deduplication. | P0 | M |
| E10-3 | GitHub Actions CI on `windows-latest`: lint, unit tests, integration tests, VSIX package artifact. | P1 | M |
| E10-4 | A README with install and usage steps for the VSIX. | P1 | S |

## 7. Release Plan

| Sprint | Length | Scope | Exit criteria |
|--|--|--|--|
| Sprint 0 | 1 week | Spikes (section 16), repo, scaffold, CI skeleton | Spikes answered, `F5` launches the extension |
| Sprint 1 | 2 weeks | E1-1/2/3/4/6/8, E2-1/2, E7-1, E4-1/2 | Click-to-read on prose with Edge voice |
| Sprint 2 | 2 weeks | E1-5, E3-1/2/3, E9-1/2, E5-1/2/5, E6-1/4 | Highlighting, settings sidebar, cache, code placeholders and C# summaries |
| Sprint 3 | 2 weeks | E8 (all), E9-3, E3-4/5/6, E2-4 | ElevenLabs with every spend control passing its acceptance tests |
| Sprint 4 | 2 weeks | E5-3/4, E6-2/3, E3-7, E10-1 | C# and XML Full level with golden tests |
| Sprint 5 | 2 weeks | E1-7/9, E7-2/3, E2-5/6, E3-8, E4-3, E10-3/4, P2 items as capacity allows | v1.0 VSIX |

MVP (internal use) = end of Sprint 2. v1.0 = end of Sprint 5.

## 8. Definition of Done

- Acceptance criteria pass.
- Unit tests are written and green. Speaking rules have golden-file fixtures.
- No ElevenLabs request is made in any automated test (the provider is stubbed).
- Works on Windows 11 with the current stable VS Code.
- Themed correctly in light, dark and high-contrast themes.
- The webview is reachable by keyboard, with ARIA labels on toolbar buttons.
- README and the settings reference are updated.

---

## Part B — Technical Specification

## 9. Architecture

### 9.1 Overview

```
┌────────────────────────── Extension Host (Node, TypeScript) ──────────────────────────┐
│                                                                                        │
│  extension.ts (composition root, manual wiring, no DI container)                       │
│                                                                                        │
│  MarkdownPipeline ──► BlockModel[] ──► SpeechPlanner ──► SpeechUnit[]                  │
│     remark-parse        blocks with      per block:       spoken text + source spans  │
│     remark-gfm          source offsets   ProseSpeaker /                                │
│                                          CSharpSpeaker /                               │
│                                          XmlSpeaker                                    │
│                                                                                        │
│  PlaybackController ──► SynthesisService ──► AudioCache ──► TtsProvider               │
│     queue, position       dedupe in-flight    disk, hash      EdgeProvider             │
│                                                               WindowsProvider          │
│                                               BudgetGuard ──► ElevenLabsProvider       │
│                                                                                        │
│  SettingsStore (configuration + SecretStorage)    UsageLedger (globalState)            │
└──────────────┬─────────────────────────────────────────────────┬───────────────────────┘
               │ postMessage                                     │ postMessage
     ┌─────────▼─────────┐                             ┌─────────▼─────────┐
     │ Reader WebviewPanel│                             │ Settings WebviewView│
     │ rendered markdown  │                             │ Activity Bar sidebar│
     │ floating toolbar   │                             └────────────────────┘
     │ <audio> playback   │
     │ highlighting       │
     └────────────────────┘
```

### 9.2 Stack

| Concern | Choice |
|--|--|
| Language | TypeScript, strict mode |
| Bundler | esbuild (two bundles: extension host and webview) |
| Markdown | `unified` + `remark-parse` + `remark-gfm` (mdast with position info) |
| Markdown → HTML | `remark-rehype` + `rehype-sanitize` + `rehype-stringify` |
| C# parsing | `web-tree-sitter` + `tree-sitter-c-sharp.wasm` (error-tolerant for snippets) |
| XML parsing | `saxes` (streaming, tolerant). Fragments are wrapped in a synthetic root before parsing. |
| Sentence splitting | `Intl.Segmenter` with `granularity: "sentence"` |
| Edge voice | `@andresaya/edge-tts` ([GitHub](https://github.com/andresayac/edge-tts)), current endpoint `api.msedgeservices.com`. Replaced `msedge-tts` in 0.1.1 after its older endpoint dropped 40–80% of requests. |
| Windows voice | PowerShell + `System.Speech.Synthesis.SpeechSynthesizer` (child process) |
| ElevenLabs | Direct HTTPS calls (no SDK needed) |
| Tests | Mocha via `@vscode/test-cli` / `@vscode/test-electron`; plain unit tests for pure modules |
| Packaging | `@vscode/vsce package` → `.vsix` |

Design constraint from the product owner: no dependency-injection container. All services are constructed and wired by hand in `extension.ts` and passed through constructors.

### 9.3 Module Layout

```
src/
  extension.ts                 composition root, command registration
  config/SettingsStore.ts      typed settings + SecretStorage access
  markdown/MarkdownPipeline.ts mdast → BlockModel[]
  markdown/HtmlRenderer.ts     mdast → sanitized HTML with data-block-id
  speech/SpeechPlanner.ts      BlockModel → SpeechUnit[]
  speech/ProseSpeaker.ts
  speech/csharp/CSharpSpeaker.ts
  speech/csharp/rules/*.ts     one file per node category (declarations, statements, ...)
  speech/xml/XmlSpeaker.ts
  speech/Names.ts              identifier splitting + pronunciation dictionary
  tts/TtsProvider.ts           interface
  tts/EdgeProvider.ts
  tts/WindowsProvider.ts
  tts/ElevenLabsProvider.ts
  tts/BudgetGuard.ts           wraps ElevenLabsProvider
  tts/SynthesisService.ts      cache lookup + in-flight dedupe
  cache/AudioCache.ts
  usage/UsageLedger.ts
  playback/PlaybackController.ts
  ui/ReaderPanel.ts            WebviewPanel host
  ui/SettingsViewProvider.ts   WebviewViewProvider host
  ui/StatusBar.ts
webview/
  reader/main.ts, toolbar.ts, highlighter.ts, player.ts
  settings/main.ts
test/
  unit/...
  golden/csharp/*.cs + *.summary.txt / *.signatures.txt / *.full.txt
  golden/xml/*.xml + *.summary.txt / *.full.txt
```

### 9.4 Core Types

```ts
type BlockKind = "heading" | "paragraph" | "listItem" | "blockquote" | "table" | "code";
type CodeLanguage = "csharp" | "xml" | "other";
type ReadLevel = "summary" | "signatures" | "full";

interface SourceSpan {
  start: number;   // offset in the block's source text
  end: number;
}

interface BlockModel {
  id: string;                  // stable: hash of kind + normalized source text
  kind: BlockKind;
  sourceText: string;
  sourceStart: number;         // offset in the whole document
  language?: CodeLanguage;     // code blocks only
  lineCount?: number;
}

interface SpeechSegment {
  text: string;                // spoken words
  source: SourceSpan;          // span in BlockModel.sourceText this came from
  pauseAfterMs: number;        // 0, 150 (short), 400 (block end)
}

interface SpeechUnit {
  blockId: string;
  level: ReadLevel;
  segments: SpeechSegment[];
  spokenText: string;          // segments joined; this is what is synthesized and hashed
}

interface WordTiming {
  spokenStart: number;         // char offset in spokenText
  spokenEnd: number;
  startMs: number;
  endMs: number;
}

interface SynthesisResult {
  audioPath: string;           // file in the cache folder
  mimeType: string;            // "audio/webm" | "audio/mpeg" | "audio/wav"
  timings: WordTiming[];
  fromCache: boolean;
}

interface TtsProvider {
  readonly id: "edge" | "windows" | "elevenlabs";
  listVoices(): Promise<VoiceInfo[]>;
  synthesize(request: SynthesisRequest, cancel: AbortSignal): Promise<RawSynthesis>;
}
```

### 9.5 Contribution Points (`package.json`)

| Contribution | Detail |
|--|--|
| `activationEvents` | `onLanguage:markdown` (commands and views are activated implicitly) |
| `contributes.commands` | `readAloud.openReader`, `readAloud.readClipboard`, `readAloud.readSelection`, `readAloud.toggle`, `readAloud.stop`, `readAloud.next`, `readAloud.previous`, `readAloud.useElevenLabsForSession`, `readAloud.setElevenLabsKey`, `readAloud.clearCache` |
| `contributes.menus["editor/title"]` | `readAloud.openReader` with `when: editorLangId == markdown`, group `navigation`. One icon only; other actions go in the overflow menu, per the [editor actions guidelines](https://code.visualstudio.com/api/ux-guidelines/editor-actions). |
| `contributes.menus["editor/context"]` | `readAloud.readSelection` when `editorLangId == markdown && editorHasSelection` |
| `contributes.viewsContainers.activitybar` | `readAloud` container with the speaker icon |
| `contributes.views.readAloud` | `readAloud.settings`, `type: "webview"` |
| `contributes.keybindings` | `readAloud.toggle` → `ctrl+alt+r` |
| `contributes.configuration` | See section 13 |

### 9.6 Webview Messaging

Host → Reader:

| Message | Payload |
|--|--|
| `render` | `{ html, blocks: { id, kind, language?, lineCount? }[] }` |
| `play` | `{ blockId, audioUri, mimeType, timings, segments, rate }` |
| `queue` | `{ blockId, audioUri, mimeType, timings, segments }` (read-ahead) |
| `state` | `{ status: "idle" \| "loading" \| "playing" \| "paused", blockId?, provider }` |
| `budget` | `{ remainingToday, remainingMonth, providerRemaining?, resetAt? }` |
| `confirmSpend` | `{ requestId, chars }` |
| `error` | `{ message }` |

Reader → Host:

| Message | Payload |
|--|--|
| `clickBlock` | `{ blockId, level?, forceElevenLabs: boolean }` |
| `control` | `{ action: "pause" \| "resume" \| "stop" \| "next" \| "previous" }` |
| `setRate` | `{ rate }` |
| `ended` | `{ blockId }` |
| `confirmSpendResult` | `{ requestId, approved }` |

Webview security: a strict CSP (`default-src 'none'`, scripts by nonce, `media-src ${webview.cspSource}`), and `localResourceRoots` limited to `dist/webview` and the cache folder. Audio is served with `webview.asWebviewUri(cacheFileUri)`.

### 9.7 Playback

- The audio plays in the webview's `<audio>` element. A click in the webview counts as the user gesture that permits playback.
- Speed uses `audio.playbackRate`, which keeps pitch by default (`preservesPitch`). No re-synthesis happens on a speed change.
- Highlighting: on `timeupdate` plus a `requestAnimationFrame` loop, find the active `WordTiming` (binary search), map `spokenStart` to the matching `SpeechSegment`, map that to its `SourceSpan`, then to a DOM range.
- The rendered prose wraps words in `<span data-o="start-end">`. Code blocks render each tree-sitter leaf token as a span with source offsets.
- Gapless continuation: the next block's audio is preloaded in a second `<audio>` element when the current one passes 70%.
- Read-ahead: Edge/Windows defaults to 2 blocks; ElevenLabs defaults to 0 (maximum 1).

## 10. C# Speaking Specification

### 10.1 Principles

1. Read what the code means, not how it is typed.
2. Punctuation is always silent: `{ } ( ) ; ,` become pauses or nothing.
3. Speak modifiers that change behavior. Skip modifiers that only control visibility (configurable).
4. Speak names as words.
5. Output must be deterministic. The same input and settings always produce the same `spokenText`; the cache depends on it.

### 10.2 Names (`Names.ts`)

| Rule | Example | Spoken |
|--|--|--|
| Split PascalCase / camelCase | `GetOrderById` | "Get Order By Id" |
| Keep acronym runs | `XMLParser`, `HttpClient` | "X M L Parser", "Http Client" |
| Drop leading underscore | `_repository` | "repository" |
| Drop `this.` | `this.total` | "total" |
| Split digits | `Grid1` | "Grid 1" |
| Pronunciation dictionary | `Id`, `Dto`, `Db`, `Wisej` | "I D", "D T O", "database", "Wiz J" |
| `I` prefix on interfaces | `IOrderService` | "I Order Service" |

The dictionary is matched on whole split words, case-sensitive, after splitting.

### 10.3 Rules

Modifiers:

| Modifier | Default | Placement |
|--|--|--|
| `public`, `private`, `protected`, `internal` | Skip | n/a |
| `sealed`, `partial`, `extern`, `unsafe` | Skip | n/a |
| `static`, `async`, `abstract`, `virtual`, `override` | Read | Before the kind: "Static async method ..." |
| `readonly`, `const` | Read | After the type: "..., read-only" / "..., constant" |

Declarations:

| Code | Spoken |
|--|--|
| `namespace Contoso.Orders;` | "Namespace Contoso Orders." |
| `using System.Linq;` | Skipped (a run of usings → "Usings skipped.") |
| `public class OrderService : IOrderService` | "Class Order Service, implements I Order Service." |
| `public class Admin : User, IAuditable` | "Class Admin, inherits from User, implements I Auditable." (base class = the first entry not matching `^I[A-Z]`) |
| `public interface IOrderService` | "Interface I Order Service." |
| `public record OrderDto(int Id, string Name);` | "Record Order D T O, with int I D and string Name." |
| `public struct Point` | "Struct Point." |
| `public enum Status { Open, Closed }` | "Enum Status: Open, Closed." |
| `private readonly IOrderRepository _repository;` | "Field repository, an I Order Repository, read-only." |
| `private const int MaxRetries = 3;` | "Field Max Retries, an int, constant, equals 3." |
| `public string Name { get; set; }` | "Property Name, a string." |
| `public int Count { get; }` | "Property Count, an int, read-only." |
| `public int Count { get; private set; }` | "Property Count, an int." |
| `public bool IsEmpty => _items.Count == 0;` | "Property Is Empty, a bool, returns items Count equals zero." |
| `public OrderService(IOrderRepository repository)` | "Constructor, takes repository." |
| `public void Save(Order order, bool force)` | "Method Save. Takes Order order and bool force." |
| `public async Task<Order?> GetByIdAsync(int id)` | "Async method Get By Id Async. Takes int id. Returns a nullable Order." |
| `public T Find<T>(int id) where T : class` | "Method Find, generic in T. Takes int id. Returns T." (constraints skipped) |
| `[TestMethod]`, `[HttpGet("{id}")]` | "Test Method attribute." / "Http Get attribute." |

Parameter rule: with 1–3 parameters, read "type name" for each. With more than 3, read "Takes N parameters: name, name, name ..." (names only). `void` and `Task` (non-generic) returns are not spoken.

Types:

| Code | Spoken |
|--|--|
| `List<string>` | "list of string" |
| `Dictionary<int, List<Order>>` | "dictionary of int to list of Order" |
| `IEnumerable<Order>` | "I Enumerable of Order" |
| `int[]` / `int[,]` | "int array" / "two-dimensional int array" |
| `Order?` | "nullable Order" |
| `(int Id, string Name)` | "a pair of int I D and string Name" (3+ → "a tuple of ...") |
| `Task<Order>` | "Task of Order" |
| `Func<int, bool>` | "function from int to bool" |
| `Action<string>` | "action taking string" |

Statements:

| Code | Spoken |
|--|--|
| `var total = a + b;` / `int total = a + b;` | "total equals a plus b." |
| `total = 0;` | "Set total to zero." |
| `total += 5;` / `total -= 5;` | "Add 5 to total." / "Subtract 5 from total." |
| `count++;` / `count--;` | "Increment count." / "Decrement count." |
| `if (cond) { ... }` | "If cond:" |
| `else if (cond)` / `else` | "Otherwise, if cond:" / "Otherwise:" |
| `foreach (var order in orders)` | "For each order in orders:" |
| `for (int i = 0; i < n; i++)` | "Loop i from zero to n:" (non-standard `for` → "Loop:" then the parts) |
| `while (running)` / `do { } while (x)` | "While running:" / "Repeat, while x:" |
| `switch (status)` + `case Status.Open:` + `default:` | "Depending on status. When Open: ... Otherwise: ..." |
| `x switch { A => 1, _ => 0 }` | "depending on x: A gives 1, otherwise 0" |
| `break;` / `continue;` | "Stop the loop." / "Skip to the next item." |
| `try` / `catch (IOException ex)` / `catch` / `finally` | "Try:" / "If an I O Exception happens:" / "If anything fails:" / "Finally:" |
| `using var conn = Open();` | "Using conn, equals Open." |
| `using (var conn = Open()) { }` | "Using conn, equals Open:" |
| `lock (_sync)` | "Locked on sync:" |
| `return order;` / `return;` | "Return order." / "Return." |
| `yield return item;` | "Yield item." |
| `throw new ArgumentException("Invalid id", nameof(id));` | "Throw Argument Exception, 'Invalid id'." (arguments after the message are skipped) |
| `throw;` | "Rethrow." |
| `await _repository.FindAsync(id)` | "await repository Find Async, with id" |
| `Save(order, true)` | "Save, with order and true" |
| `new Order()` / `new Order { Id = 5, Name = "A" }` | "new Order" / "new Order, with I D 5 and Name 'A'" |
| `new List<int> { 1, 2, 3 }` / `[1, 2, 3]` | "a new list of int: 1, 2, 3" / "a list: 1, 2, 3" |
| `$"Total: {total}"` | "'Total: total'" |
| `nameof(id)` / `typeof(Order)` | "name of id" / "type of Order" |
| `(int)value` / `value as Order` | "value as int" / "value as Order" |
| `default` / `default(T)` | "default" / "default T" |

LINQ and lambdas:

| Code | Spoken |
|--|--|
| `orders.Where(o => o.IsActive)` | "orders, where o Is Active" |
| `.Select(o => o.Id)` | "then select o I D" |
| `.OrderBy(o => o.Date)` / `.OrderByDescending(...)` | "then sort by o Date" / "then sort by o Date, descending" |
| `.First()` / `.FirstOrDefault(...)` | "then the first" / "then the first, or default, where ..." |
| `.Any(o => o.IsLate)` / `.Count()` | "then whether any o Is Late" / "then the count" |
| `.ToList()` / `.ToArray()` | "then to list" / "then to array" |
| Other method chains | "then Method Name" |
| Lambda with a block body | "a function of x:" then its statements |

Operators:

| Code | Spoken |
|--|--|
| `+ - * / %` | "plus", "minus", "times", "divided by", "modulo" |
| `==`, `!=` | "equals", "does not equal" |
| `>`, `<`, `>=`, `<=` | "is greater than", "is less than", "is at least", "is at most" |
| `&&`, `\|\|`, `!x` | "and", "or", "not x" |
| `x == null`, `x is null` / `x != null`, `x is not null` | "x is null" / "x is not null" |
| `x?.Name` | "x's Name, if x exists" |
| `a ?? b` / `a ??= b` | "a, or b if null" / "if a is null, set it to b" |
| `a ? b : c` | "if a then b, otherwise c" |
| `x is Order o` | "x is an Order, called o" |
| `x!` | "x" (null-forgiving operator is silent) |
| `=>` (expression body) | "returns" |
| Numbers | Spoken naturally: `0` → "zero", `1_000` → "1000", `0.5m` → "0.5" |

Structure and comments:

| Element | Behavior |
|--|--|
| Block open | A colon plus a short pause (150 ms) |
| Block close | A longer pause (400 ms). No spoken marker by default. |
| Leaving a nested block (depth ≥ 2) | "After the if." / "After the loop." / "After the try." (setting: none / nested only / always) |
| `// text` | "Note: text." |
| `/* text */` | "Note: text." |
| `/// <summary>text</summary>` | Read as plain prose right before the member's declaration |
| `/// <param name="id">text</param>` | "Parameter id: text." (Signatures and Full levels) |
| `/// <returns>text</returns>` | "Returns: text." |
| `<see cref="OrderService"/>` | "Order Service" |
| `#region` / `#endregion` | "Region: name." / skipped |
| `#if` and other directives | Skipped |
| Parse errors (`ERROR` nodes) | The node's text is read with the Names rules, symbols dropped. It never throws. |

### 10.4 Read Levels

| Level | Content |
|--|--|
| Summary (default on click) | "C# code block. Class Order Service. Three methods: Load, Save, Validate. One property." For a single method: its signature line only. For loose statements: "N statements, starting with: ..." plus the first statement. |
| Signatures | For each type and member: its declaration line plus the `<summary>` text. Bodies are skipped. |
| Full | Every declaration and statement, in source order. |

### 10.5 Implementation Notes

- One `tree-sitter` parse per code block. Cache parse results by block ID.
- Snippet tolerance: when the root parse contains `ERROR` nodes at the top level, retry wrapping the code in `class __W { ... }`, then in `class __W { void __M() { ... } }`. Use the wrapping with the fewest errors, then exclude the synthetic nodes from speech and offsets.
- Dispatch is a `switch` on `node.type` that calls one rule function per category (declarations, statements, expressions, types). Every emitted segment carries the `SourceSpan` of the node that produced it.
- Unknown node types fall back to "read children" so new syntax never crashes.
- Rule changes that alter `spokenText` change the cache key for that block only (section 12).

## 11. XML Speaking Specification

| XML | Spoken |
|--|--|
| `<?xml version="1.0"?>` | Skipped |
| `xmlns`, `xmlns:x="..."` | Skipped |
| Namespace prefixes (`x:Name`, `wpf:Grid`) | Prefix dropped (setting: drop / read) |
| `<Order id="5" status="open">` with children | "Order, with id 5 and status open:" |
| `<Name>Ben</Name>` (text only) | "Name: Ben." |
| `<Order />` / `<Order></Order>` | "Empty Order." |
| 3+ consecutive siblings with the same name | "Three Items:" then each one is read (setting: group / don't group) |
| Nested more than 2 levels | "Inside Order:" before the children |
| Leaving a nest deeper than 2 | "After Order." |
| `<!-- note -->` | "Note: note." |
| `<![CDATA[ ... ]]>` | "Raw text:" then the content |
| Entities `&amp; &lt; &gt; &quot; &apos;` | "and", "less than", "greater than", or silent quotes |
| Names and attribute values in PascalCase/camelCase | Split with the Names rules |
| `<PackageReference Include="Newtonsoft.Json" Version="13.0.3" />` | "Package Reference, with Include Newtonsoft Json and Version 13.0.3." |

Summary level: "XML code block. Root Configuration, with 4 children: App Settings, Connection Strings, and 2 more."

Fragments: when the text has multiple roots or no root, wrap it in `<__root>` before parsing and leave the wrapper out of speech. On a hard parse error, fall back to reading element names in order of appearance.

## 12. Synthesis, Cache and Spend Control

### 12.1 Cache Key

```
key = sha256(
  providerId + "|" +
  voiceId + "|" +
  modelId + "|" +
  canonicalJson(voiceSettings) + "|" +
  outputFormat + "|" +
  normalize(spokenText)
)
```

- `normalize`: Unicode NFC, collapse whitespace runs to a single space, trim.
- Speed is not part of the key; it is applied at playback.
- The key does not include the source Markdown, so the same spoken text from any file or the clipboard is a cache hit.

### 12.2 Storage

- Location: `context.globalStorageUri/cache/<provider>/<key[0..2]>/<key>.<ext>` plus `<key>.json` (timings, character count, created time, last-used time).
- Index: `cache/index.json` with size and last-used time, for LRU.
- Edge/Windows: LRU eviction above `readAloud.cache.maxSizeMB` (default 500).
- ElevenLabs: never evicted automatically. Cleared only by "Clear all cache" plus a confirmation that shows the character count that would have to be regenerated.

### 12.3 Request Flow (`SynthesisService.synthesize`)

```
function synthesize(unit, provider):
    key = computeKey(unit, provider)

    if cache.has(key):
        return cache.get(key)                       // zero cost

    if inFlight.has(key):
        return inFlight.get(key)                    // attach to existing request

    if provider.id == "elevenlabs":
        decision = budgetGuard.check(unit.spokenText.length)
        if decision == BLOCK:   raise BudgetExceeded(details)
        if decision == CONFIRM: if not askUser(chars): raise Cancelled

    promise = provider.synthesize(unit)
    inFlight.set(key, promise)
    try:
        raw = await promise
        cache.put(key, raw)                         // stored even if the user pressed stop
        if provider.id == "elevenlabs": ledger.record(chars, key)
        return cache.get(key)
    finally:
        inFlight.delete(key)
```

Stop or cancel stops playback only. It does not abort an in-flight ElevenLabs request, so billed audio is never discarded. Edge requests may be aborted.

### 12.4 Budget Guard

| Check | Default | Result |
|--|--|--|
| ElevenLabs not explicitly enabled for this session or block | n/a | BLOCK (route to free voice) |
| `chars > perRequestCap` | 5,000 | BLOCK |
| `todayUsed + chars > dailyBudget` | 10,000 | BLOCK |
| `monthUsed + chars > monthlyBudget` | 30,000 | BLOCK |
| Provider quota known and `chars > remaining` | n/a | BLOCK |
| `chars > confirmThreshold` | 1,500 | CONFIRM |
| Otherwise | n/a | ALLOW |

- The ledger lives in `context.globalState` (`readAloud.usage`), keyed by local date, with a rolling 90-day log of `{ time, chars, voiceId, key }`.
- Provider quota: `GET https://api.elevenlabs.io/v1/user/subscription` reads `character_count`, `character_limit` and `next_character_count_reset_unix` ([ElevenLabs docs](https://elevenlabs.io/docs/api-reference/user/subscription/get)). It is fetched on startup, after each generation, and at most once per 5 minutes otherwise. This is a free metadata call.
- The budget is checked against ElevenLabs characters before sending, using the normalized `spokenText` length.

### 12.5 Provider Details

Edge (default):

- `@andresaya/edge-tts` `generate()` returns audio plus word boundaries in one call. Output `WEBM_24KHZ_16BIT_MONO_OPUS`. Boundary offsets come in 100-ns ticks; convert to ms by dividing by 10,000 ([msedge-tts README](https://unpkg.com/msedge-tts@2.1.1/README.md)).
- Prosody `rate` stays at 1.0; speed is handled at playback.
- XML-escape all text before it goes into SSML.
- Risk: this is the unofficial Edge Read Aloud endpoint. It changed in December 2025 (an Edge user agent became required) and the library was patched ([msedge-tts README](https://unpkg.com/msedge-tts@2.1.1/README.md)). Pin the version, wrap it behind `TtsProvider`, and fall back to Windows voices on failure.

Windows (offline fallback):

- A PowerShell child process uses `System.Speech.Synthesis.SpeechSynthesizer`, `SetOutputToWaveFile`, and `SpeakProgress` events (character position and audio position) for word timings.
- Voices come from `GetInstalledVoices()`.
- Output: WAV.

ElevenLabs (opt-in):

- `POST https://api.elevenlabs.io/v1/text-to-speech/{voice_id}/with-timestamps` returns `audio_base64` plus a character-level `alignment` ([ElevenLabs docs](https://elevenlabs.io/docs/api-reference/text-to-speech/convert-with-timestamps)). Convert character timings to word timings by grouping on whitespace.
- Header `xi-api-key` comes from `context.secrets.get("readAloud.elevenLabsKey")`.
- Default `output_format`: `mp3_44100_128` (the API default), pending spike S2.
- No automatic retries on 4xx. One retry on network failure or 5xx, and only when the response wasn't received.
- Voice list: `GET /v1/voices`, cached for 24 h.

## 13. Settings Reference (`contributes.configuration`)

| Key | Type | Default |
|--|--|--|
| `readAloud.provider` | `"edge" \| "windows"` | `"edge"` (ElevenLabs is never a default) |
| `readAloud.edge.voice` | string | `"en-US-AndrewNeural"` |
| `readAloud.windows.voice` | string | first installed voice |
| `readAloud.elevenLabs.voiceId` | string | `""` |
| `readAloud.elevenLabs.modelId` | string | TBD in Sprint 3 |
| `readAloud.elevenLabs.afterBlock` | `"stop" \| "continueFree"` | `"continueFree"` |
| `readAloud.elevenLabs.readAhead` | 0–1 | 0 |
| `readAloud.elevenLabs.readCode` | boolean | false |
| `readAloud.elevenLabs.confirmThreshold` | number | 1500 |
| `readAloud.elevenLabs.perRequestCap` | number | 5000 |
| `readAloud.elevenLabs.dailyBudget` | number | 10000 |
| `readAloud.elevenLabs.monthlyBudget` | number | 30000 |
| `readAloud.speed` | 0.5–2.5 | 1.0 |
| `readAloud.highlight` | `"word" \| "sentence" \| "none"` | `"word"` |
| `readAloud.autoOpenReader` | boolean | false |
| `readAloud.code.defaultLevel` | `"skip" \| "summary" \| "signatures" \| "full"` | `"summary"` |
| `readAloud.code.otherLanguages` | `"announce" \| "silent"` | `"announce"` |
| `readAloud.csharp.readAccessModifiers` | boolean | false |
| `readAloud.csharp.attributes` | `"name" \| "full" \| "skip"` | `"name"` |
| `readAloud.csharp.blockEndMarkers` | `"none" \| "nested" \| "always"` | `"nested"` |
| `readAloud.csharp.readAsyncSuffix` | boolean | true |
| `readAloud.xml.namespacePrefixes` | `"drop" \| "read"` | `"drop"` |
| `readAloud.xml.groupSiblings` | boolean | true |
| `readAloud.pronunciation` | object (word → spoken) | `{ "Id": "I D", "Dto": "D T O", "Db": "database", "Wisej": "Wiz J" }` |
| `readAloud.cache.maxSizeMB` | number | 500 |

Secret (not a setting): `readAloud.elevenLabsKey` in `SecretStorage`. The sidebar key field is write-only. It shows "Key saved" or "No key", never the value.

## 14. Language Detection

| Fence info string | Language |
|--|--|
| `csharp`, `cs`, `c#` | C# |
| `xml`, `xaml`, `csproj`, `config`, `props`, `targets`, `resx` | XML |
| none, first non-space character is `<` | XML |
| none, matches `\b(class|namespace|using|public|private|var|void|return)\b` | C# |
| anything else | other: announced as "{Language} code block, N lines, skipped" |

## 15. Non-Functional Requirements

| Area | Requirement |
|--|--|
| Latency | First audio within 1.5 s after a click (Edge, cold). Under 150 ms for a cache hit. |
| Gaps | Under 300 ms between blocks during continuous playback. |
| Parse performance | Under 50 ms per code block up to 300 lines. |
| Memory | Extension host under 150 MB during playback. |
| Reliability | No unhandled exception from any speaker for any input (fuzz test with random snippets). |
| Security | API key only in SecretStorage, never logged. Strict webview CSP. Sanitized HTML. |
| Privacy | Text goes only to the selected provider. No telemetry. |
| Accessibility | Toolbar buttons have ARIA labels. Full keyboard control. Theme color tokens only. |

## 16. Spikes (Sprint 0)

| ID | Question | Outcome needed |
|--|--|--|
| S1 | Do `web-tree-sitter` and `tree-sitter-c-sharp.wasm` load in the extension host bundle, and how well do they handle Claude-style snippets? | Go/no-go plus a snippet-wrapping strategy |
| S2 | Does the VS Code webview `<audio>` play WebM/Opus, MP3 and WAV from `asWebviewUri`? | Confirmed formats; if MP3 fails, choose an ElevenLabs format that plays or decode with Web Audio |
| S3 | Edge library stability (answered in 0.1.1: `msedge-tts` 6/10, `@andresaya/edge-tts` 10/10 from a home connection): latency, word-boundary accuracy, behavior on a 3,000-character block | Chunking limit per request |
| S4 | Accuracy of Windows `SpeakProgress` timings for highlighting | Use for word highlight, or sentence-only |
| S5 | ElevenLabs `with-timestamps` alignment → word-timing conversion, using a stub fixture (one real call total) | Conversion function plus a fixture for tests |

## 17. Risks

| Risk | Impact | Mitigation |
|--|--|--|
| The Edge endpoint changes or blocks access | Default voice breaks | Pinned library behind an interface; automatic Windows fallback; ElevenLabs as manual fallback |
| An ElevenLabs cost surprise | Real money | Opt-in only, permanent cache, in-flight dedupe, budget guard, no auto-retry on 4xx, no ElevenLabs calls in tests |
| C# rules sound awkward on real code | Poor comprehension | Golden files from real Claude replies; tune rules each sprint; settings for verbosity |
| tree-sitter misparses fragments | Wrong or garbled speech | Wrapping strategy plus a graceful `ERROR` node fallback |
| Webview audio codec limits | No playback for some formats | Spike S2 before building the providers |

## 18. Decisions Log

| Decision | Status |
|--|--|
| Windows only | Decided |
| Markdown input only; code handling limited to C# and XML blocks | Decided |
| Edge neural voices as the default; ElevenLabs opt-in with a key | Decided |
| ElevenLabs never generates more than the clicked block by default and never regenerates cached text | Decided |
| Floating toolbar inside the Reader webview; settings in an Activity Bar sidebar | Decided |
| No DI container; manual wiring in `extension.ts` | Decided |
| Product name | Open |
| ElevenLabs default model and budget defaults | Open (Sprint 3) |
