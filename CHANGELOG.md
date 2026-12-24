# Changelog

## 0.1.16

- New **Pronunciation** section in the Read Aloud sidebar: add, edit, hear and remove your own words, and browse the built-in list, where each entry can be heard, edited or turned off.
- Pronunciation dictionary now applies to all text, not only inline code, with a built-in list of common developer terms (JSON, SQL, C#, .NET, async, enum and more).
- New command **Read Aloud: Fix Pronunciation**: type how a word should sound, hear it right away, then keep, change or undo it. Also on the editor right-click menu when text is selected.

## 0.1.15

- Adds a Sponsor button on the Marketplace page that links to GitHub Sponsors. The README Support section also links to Buy Me a Coffee.

## 0.1.14

- Fix: after closing the Reader, the button on the Claude chat could say "No Claude reply found". While Claude is working with tools only, the Reader shows the previous reply; it prefers chats that have replies; and with no reply yet it opens and waits.
- Fix: the title-bar button works when the focused editor group is empty, for example right after closing the Reader.
- The Read Aloud log records which tab and transcript each Open Reader used.

## 0.1.13

- Claude chat: when reading reaches the end of Claude's reply, the Reader waits and reads new text as Claude adds it, then moves on to Claude's next reply. Pause or Stop ends the wait.

## 0.1.12

- The Read Aloud sidebar uses native collapsible sections (Voice, Reading, ElevenLabs, Cache), like the Explorer. ElevenLabs and Cache start collapsed. Sections can be collapsed, resized and reordered.

## 0.1.11

- Hover a block in the Reader to show a copy button. It copies that block's Markdown to the clipboard without starting, stopping or moving playback.

## 0.1.10

- The Read Aloud button and `Ctrl+Shift+Alt+R` work on the Claude Code chat tab. The Reader shows Claude's latest reply (no tool calls, command output or thinking) from the chat's saved transcript, and updates as Claude replies.

## 0.1.9

- The Read Aloud button and `Ctrl+Shift+Alt+R` work on Claude Code's plan review panel. The Reader opens the plan file from Claude's plans folder.

## 0.1.8

- Alt+click a block to read only that block. Play then continues from the next block.

## 0.1.7

- `Ctrl+Shift+Alt+R` opens the Reader from a Markdown file or its preview.

## 0.1.6

- The Read Aloud button shows on the Markdown preview title bar.
- First Marketplace pre-release, as `bencoden.text-to-speech-for-markdown`.

## 0.1.5

- Play now always does something: it resumes a paused block, continues from the block you stopped on, or starts at
  the top before anything was read or after reading finished. Play after a playback error retries that block.
- Pressing Play while a block is loading cancels it.
- Clicks, controls, block endings and state changes are written to the Read Aloud log.

## 0.1.4

- Fix: reading stopped after the first block with "play() can only be initiated by a user gesture". The Reader now
  uses one audio element, unlocked by your first click or key press, and swaps each block's audio into it.

## 0.1.3

- Default voice is a dropdown in the sidebar, filled from the live Edge voice list (309 voices), grouped by
  language with English (United States) first. The list is cached for 24 hours.
- Edge audio is MP3 instead of WebM/Opus, a format VS Code's player is known to support.
- Errors and playback events are written to the "Read Aloud" output channel (View > Output).
- Windows voice fields are hidden from the sidebar until the Windows provider ships.

## 0.1.2

- Fix: audio didn't play in the Reader ("no supported source was found"). Audio bytes are now sent to the webview
  and played from a Blob URL instead of loading the cached file through the webview resource loader.
- Playback errors include the audio type, whether the player supports it, and the byte count.

## 0.1.1

- Edge voice now uses @andresaya/edge-tts and the current Edge endpoint (api.msedgeservices.com). The previous
  library's older endpoint dropped 40-80% of requests; the new one succeeded 10 of 10 in testing.
- Toolbar error messages wrap onto their own line instead of squeezing the toolbar.

## 0.1.0 (Sprint 1)

- Edge neural voice playback with word timings, persistent connection and retry on dropped streams
- Click-to-read: start at any block and continue forward; play/pause, stop, previous/next, speed
- Read-ahead of 2 blocks with preloading for near-gapless playback
- Disk audio cache keyed by spoken text and voice; in-flight request de-duplication
- Prose-to-speech rules for headings, paragraphs, lists, quotes, links, images, inline code and tables
- Read Clipboard / Read Selection start immediately; Reader keeps position on file edits

## 0.0.1

- Project scaffold: commands, Reader panel, settings sidebar, Markdown block pipeline, cache key, budget guard.
