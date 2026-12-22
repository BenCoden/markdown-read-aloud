# Development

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
code --install-extension text-to-speech-for-markdown-<version>.vsix
```

CI also uploads a `.vsix` artifact on every push to `main`.

## Commands

| Command | Default key |
|--|--|
| Read Aloud: Open Reader | Title bar icon, or `Ctrl+Shift+Alt+R` in a Markdown file or preview |
| Read Aloud: Read Clipboard | |
| Read Aloud: Read Selection | Editor context menu |
| Read Aloud: Play / Pause | `Ctrl+Alt+R` |
| Read Aloud: Stop / Next Block / Previous Block | `Esc` / `→` / `←` in the Reader |
| Read Aloud: Use ElevenLabs for This Session | |
| Read Aloud: Set ElevenLabs API Key | |
| Read Aloud: Clear Audio Cache | |

In the Reader, `Alt+click` a block to read only that block. `Ctrl+click` is reserved for reading one block with ElevenLabs (Sprint 3).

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
