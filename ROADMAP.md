# Roadmap

Markdown Read Aloud is built in sprints. The full spec, with acceptance criteria for every story, is in [docs/requirements.md](docs/requirements.md). Each sprint below has a [GitHub milestone](https://github.com/BenCoden/markdown-read-aloud/milestones) with one issue per remaining story.

Story IDs (E1-5, E8-2 and so on) match the requirements doc.

## Done

### Sprint 0: Scaffold
- Repo, TypeScript + esbuild build, CI on `windows-latest`, VSIX packaging.

### Sprint 1: Edge voice and click-to-read
- Reader panel with rendered Markdown (E1-1), click any block to read from there (E1-2).
- Play, pause, resume, stop, previous and next (E1-3, E1-4); speed 0.5× to 2.5× (E1-6).
- Read Clipboard (E1-8) and Read Selection (E1-9).
- Title bar button on Markdown files and previews (E2-1), floating toolbar (E2-2), keyboard shortcuts (E2-6).
- Natural spoken Markdown: headings, lists, quotes, tables, links, images (E4-1, E4-2).
- Edge neural voices with a voice dropdown (E7-1, E3-1, E3-2), disk cache by content hash (E9-1).
- Reader follows file edits and keeps your place (E1-7).
- Alt+click reads a single block.

## Next

### Sprint 2: Highlighting and code summaries
- Word highlighting with auto-scroll (E1-5).
- Default speed and highlight mode settings (E3-3).
- Cache size cap with LRU eviction (E9-2).
- C# blocks: Summary / Signatures / Full buttons (E5-1), Summary level (E5-2), partial snippets (E5-5).
- XML blocks: Summary / Full buttons (E6-1), best-effort reading of malformed XML (E6-4).

### Sprint 3: ElevenLabs
- Opt-in per session or per block with Ctrl+click (E8-1); only the clicked block is generated (E8-2).
- Stop or continue with the free voice afterwards (E8-3).
- Permanent cache, never regenerated (E8-4, E9-3); duplicate clicks join the in-flight request (E8-5).
- Confirm prompt, per-request cap, daily and monthly budgets (E8-6, E8-7, E3-5).
- Code never sent unless enabled (E8-8); local usage log and remaining quota (E8-9, E8-10, E3-6, E2-4).
- Encrypted API key entry (E3-4).

### Sprint 4: Full C# and XML reading
- C# Signatures level (E5-3) and Full level in plain English (E5-4).
- XML Summary level (E6-2) and Full level (E6-3).
- Code-reading settings and a pronunciation dictionary (E3-7).
- Golden-file tests for every C# and XML speaking rule (E10-1).

### Sprint 5: v1.0
- Windows offline voices, with automatic fallback when Edge fails (E7-2, E7-3).
- Optional auto-open of the Reader for Markdown files (E2-5).
- Cache size display and clear buttons (E3-8).
- Inline `code` spoken with the C# naming rules (E4-3).
- Integration tests in CI (E10-3).

### Later
- Toolbar collapses to a pill when idle (E2-3).
- Tables read row by row on click (E4-4).
- Word highlighting mapped to code tokens (E5-6).

## Out of Scope

- macOS and Linux.
- Code languages other than C# and XML (they are announced and skipped).
- Reading raw `.cs` or `.xml` files.
