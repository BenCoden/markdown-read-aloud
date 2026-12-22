# Changelog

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
