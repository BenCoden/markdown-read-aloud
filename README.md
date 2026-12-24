# Markdown Read Aloud

Listen to Markdown in VS Code. Click any paragraph, heading or list item, and it reads from there to the end, using free Microsoft Edge neural voices. Built for getting through long AI-generated replies quickly.

Windows only. Pre-release.

## Features

- **Click-to-read.** Open a Markdown file, its preview, a Claude Code plan or a Claude Code chat, click the speaker icon in the title bar (or press `Ctrl+Shift+Alt+R`), then click any block in the Reader. Reading continues on its own.
- **Floating toolbar.** Play/pause, stop, previous/next block and speed (0.5× to 2.5×). Drag it anywhere.
- **Free neural voices.** 309 Microsoft Edge voices, picked from a dropdown in the Read Aloud sidebar. The default is Andrew (en-US).
- **Reads Markdown naturally.** Link text only, bare URLs read as "link", image descriptions, `GetOrderById` read as "Get Order By I D", and tables announced ("Table, 3 rows, 2 columns").
- **Code blocks are announced.** "C# code block, 14 lines." Other languages are announced as skipped. Plain-English reading of C# and XML is coming.
- **Pronunciation fixes.** A built-in list says JSON as "jay-son", SQL as "sequel", C# as "C sharp", .NET as "dot net" and more. Add your own words with **Read Aloud: Fix Pronunciation**.
- **Read Clipboard.** Paste a reply straight into the Reader without saving a file.
- **Instant replay.** Every block is cached, so replaying or reopening the same text doesn't fetch it again.
- **Keeps your place.** Play resumes where you stopped. The Reader updates when you edit the file.

## Keys

| Action | Key |
|--|--|
| Open the Reader | `Ctrl+Shift+Alt+R` in a Markdown file or its preview |
| Read one block only | `Alt+click` the block |
| Copy a block as Markdown | Hover it, then click the copy icon at its top right |
| Play / pause | `Space` in the Reader, or `Ctrl+Alt+R` anywhere |
| Previous / next block | `←` / `→` in the Reader |
| Stop | `Esc` in the Reader |

Audio starts after your first click or key press in the Reader. VS Code only allows sound after you interact with the panel.

## Commands

- Read Aloud: Open Reader
- Read Aloud: Read Clipboard
- Read Aloud: Read Selection
- Read Aloud: Play / Pause, Stop, Next Block, Previous Block
- Read Aloud: Fix Pronunciation
- Read Aloud: Clear Audio Cache

## Settings

Open the Read Aloud icon in the Activity Bar for voice, speed, highlighting, code-block and cache settings. Everything is also under `readAloud.*` in VS Code settings.

### Pronunciation

Open the **Pronunciation** section in the Read Aloud sidebar to see your words and the built-in list. Add a word and how it sounds, then press **Add**; the Reader plays it right away. Each row has ▶ to hear it, **Edit**, and ✕ to remove it. Built-in entries can be turned **Off**.

Or, when the voice says a word wrong, select it in a Markdown file (or run the command and type it), choose **Read Aloud: Fix Pronunciation**, and type how it should sound. The Reader plays it right away; pick **Change** to try again or **Undo** to put it back.

- Spell letters with spaces (`S Q L`) and split syllables with hyphens (`jay-son`).
- Matching is whole-word and case-sensitive. `JSON` is fixed; `JSONL` and `json` are not.
- Your words are saved in `readAloud.pronunciation` and win over the built-in list. Set a word to `""` to turn a built-in fix off.

## Privacy

The text you play is sent to Microsoft's Edge text-to-speech service to generate audio. Audio is cached on your computer. The extension collects no telemetry.

## Known Limits

- The Edge voice relies on Microsoft's free Read Aloud service. It can be slow (1 to 8 seconds per block on a cold request) and may change without notice.
- Only the current block is highlighted. Word highlighting is coming.
- ElevenLabs voices aren't playable yet.

## Roadmap and Contributing

- [Roadmap](https://github.com/BenCoden/markdown-read-aloud/blob/main/ROADMAP.md)
- [Contributing guide](https://github.com/BenCoden/markdown-read-aloud/blob/main/CONTRIBUTING.md)
- [Report a bug or request a feature](https://github.com/BenCoden/markdown-read-aloud/issues/new/choose)

## Troubleshooting

Errors and playback events are logged under View → Output → "Read Aloud".

## Support

Markdown Read Aloud is free and open source. If it saves you time, you can [buy me a coffee](https://buymeacoffee.com/bencoden) or [sponsor me on GitHub](https://github.com/sponsors/BenCoden).
