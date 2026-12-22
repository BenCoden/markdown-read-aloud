# Publishing to the VS Code Marketplace

Status: not published. Publishing waits until the local test passes (audio plays inside the Reader).

## 1. Local Test (before anything else)

1. Download the `markdown-read-aloud-vsix` artifact from the latest CI run and unzip it.
2. `code --install-extension markdown-read-aloud.vsix`
3. Open a `.md` file, click the Read Aloud icon, click a paragraph.
4. Pass = you hear audio, and it continues to the next block.

## 2. Create the Publisher (one time)

1. Sign in at https://marketplace.visualstudio.com/manage/publishers with your Microsoft account.
2. Create publisher:
   - ID: `bencoden` (must match `publisher` in package.json)
   - Name: your display name

## 3. Create the Trusted Publishing Policy

On the `bencoden` publisher, open Trusted Publishing, expand Create, and enter:

| Field | Value |
|--|--|
| Policy name | `Release workflow` |
| Repository owner | `BenCoden` |
| Repository | `markdown-read-aloud` |
| Workflow | `publish.yml` |
| Environment | leave empty |

The repo is private, so the workflow must run successfully within 48 hours of creating the policy,
or the policy never activates. Only create it when you're ready to run step 4 the same day.

## 4. Publish

GitHub → Actions → Publish → Run workflow. Leave "Publish as a pre-release" checked for the first release.

Reference: https://code.visualstudio.com/api/working-with-extensions/publishing-extension
