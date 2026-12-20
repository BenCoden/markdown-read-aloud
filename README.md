# Markdown Read Aloud

Click-to-read text-to-speech for Markdown in VS Code, built for listening to long AI-generated replies. C# and XML code blocks are read as plain English instead of raw symbols.

Windows only. Status: Sprint 0 scaffold. See [docs/requirements.md](docs/requirements.md) for the full requirements and sprint plan.

## What Works Now

- A Read Aloud icon in the editor toolbar for Markdown files
- The Reader panel: rendered Markdown, clickable blocks, and a floating, draggable debug-style toolbar
- Code block headers ("C# code block, 14 lines") with Summary / Signatures / Full buttons; other languages are marked as skipped
- Read Clipboard and Read Selection commands
- The settings sidebar (Activity Bar), including a write-only ElevenLabs key field stored in SecretStorage
- Status bar item
- Pure, tested core modules: Markdown block pipeline, language detection, identifier speaking, cache key and budget guard

Audio playback starts in Sprint 1 (Edge voices).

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
  speech/                 speech types, Names (identifier speaking); C# and XML speakers come next
  tts/                    TtsProvider interface, provider stubs, BudgetGuard
  cache/                  CacheKey
  ui/                     ReaderPanel, SettingsViewProvider, StatusBar, messages
webview/
  reader/                 Reader page + floating toolbar
  settings/               settings sidebar page
test/
  unit/                   Mocha unit tests (no VS Code needed)
  golden/                 C# and XML speaking fixtures (Sprint 2+)
docs/requirements.md      product requirements and technical spec
```
