# Contributing

Thanks for helping. Issues and pull requests are welcome.

## Before You Start

- Check the [roadmap](ROADMAP.md) and [open issues](https://github.com/BenCoden/markdown-read-aloud/issues). Issues labeled `good first issue` are a good place to start.
- For anything larger than a small fix, open an issue first so the design can be agreed before code is written.
- The extension is Windows-only for now. PRs that add macOS or Linux support are out of scope for v1.

## Set Up

Requires Windows, Node 22 and VS Code 1.95 or later.

```powershell
npm install
npm run build
npm run typecheck
npm run test:unit
```

Press `F5` in VS Code to launch an Extension Development Host. More detail is in [docs/development.md](docs/development.md).

## Code Style

- TypeScript strict mode. `npm run typecheck` must pass.
- Wiring is manual in `src/extension.ts`. Don't add a dependency-injection container.
- Prefer named functions and methods over inline arrow functions.
- Keep VS Code API calls at the edges (`src/extension.ts`, `src/ui/`) so the logic can be unit tested without VS Code.
- New behavior needs unit tests in `test/unit/`. C# and XML speaking rules need golden tests in `test/golden/`.

## ElevenLabs

ElevenLabs costs the user money. Any change that can send text to ElevenLabs must keep every spend control in section 8 of [docs/requirements.md](docs/requirements.md): opt-in only, clicked block only, permanent cache, no duplicate requests, budget checks. PRs that weaken these won't be merged.

## Pull Requests

1. Fork the repo and create a branch from `main`.
2. Keep each PR to one change, and reference its issue (`Fixes #12`).
3. Add a line to `CHANGELOG.md` under an "Unreleased" heading.
4. Make sure CI passes.

## License

By contributing, you agree your contributions are licensed under the [MIT License](LICENSE).
