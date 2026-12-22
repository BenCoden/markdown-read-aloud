# Markdown Read Aloud

Click-to-read text-to-speech for Markdown in VS Code, built for listening to long AI-generated replies. C# and XML code blocks are read as plain English instead of raw symbols.

Windows only. Status: Sprint 1 (Edge voice playback and click-to-read). See [docs/requirements.md](docs/requirements.md) for the full requirements and sprint plan.

## What Works Now

- A Read Aloud icon in the editor toolbar for Markdown files
- The Reader panel: rendered Markdown, a floating, draggable debug-style toolbar, and click-to-read
- Click any heading, paragraph, list item, quote, table or code block: reading starts there and continues forward
- Play/pause, stop, previous/next block, and speed from 0.5× to 2.5× (applied at playback, never re-generated)
- Free Microsoft Edge neural voices (default `en-US-AndrewNeural`) on the current Edge endpoint, with automatic retries
- The next 2 blocks are generated ahead and preloaded so playback continues without a gap
- Every generated block is cached on disk; replaying, re-clicking or reopening the same text is instant and makes no request
- Prose rules: link text only, bare URLs read as "link", image alt text, inline code spoken as words, tables announced
- Code blocks are announced ("C# code block, 14 lines"); other languages are announced as skipped. Plain-English C# and XML reading comes in Sprint 2
- Read Clipboard and Read Selection start reading immediately
- The Reader re-renders when the file changes and keeps your place if the current block still exists
- The settings sidebar (Activity Bar), including a write-only ElevenLabs key stored in SecretStorage

ElevenLabs playback is Sprint 3. Word highlighting is Sprint 2 (word timings are already collected).

## Develop

```powershell
npm install
npm run build        # or: npm run watch
npm run typecheck
npm run test:unit
```

Press `F5` in VS Code to launch an Extension Development Host. It opens the `docs` folder; open `requirements.md` and click the Read Aloud icon.

## Install Locally

```powershell
npx @vscode/vsce package --no-dependencies
code --install-extension markdown-read-aloud-0.0.1.vsix
```

CI also uploads a `.vsix` artifact on every push to `main`.

## Commands

| Command | Default key |
|--|--|
| Read Aloud: Open Reader | Editor toolbar icon |
| Read Aloud: Read Clipboard | |
| Read Aloud: Read Selection | Editor context menu |
| Read Aloud: Play / Pause | `Ctrl+Alt+R` |
| Read Aloud: Stop / Next Block / Previous Block | `Esc` / `→` / `←` in the Reader |
| Read Aloud: Use ElevenLabs for This Session | |
| Read Aloud: Set ElevenLabs API Key | |
| Read Aloud: Clear Audio Cache | |

In the Reader, `Ctrl+click` a block to read just that block with ElevenLabs.

## Project Layout

```
src/
  extension.ts            composition root (manual wiring, no DI container)
  config/                 SettingsStore (configuration + SecretStorage)
  markdown/               MarkdownPipeline, HtmlRenderer, LanguageDetector
  speech/                 ProseSpeaker, SpeechPlanner, Names; C# and XML speakers come next
  tts/                    TtsProvider, EdgeProvider, SynthesisService (cache + in-flight dedupe), BudgetGuard
  cache/                  CacheKey, AudioCache
  playback/               PlaybackController (click-to-read queue), ReaderSynthesizer
  ui/                     ReaderPanel, SettingsViewProvider, StatusBar, messages
webview/
  reader/                 Reader page + floating toolbar
  settings/               settings sidebar page
test/
  unit/                   Mocha unit tests (no VS Code needed)
  golden/                 C# and XML speaking fixtures (Sprint 2+)
docs/requirements.md      product requirements and technical spec
```
