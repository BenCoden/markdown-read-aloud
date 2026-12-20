import * as vscode from "vscode";
import { randomBytes } from "node:crypto";

export interface WebviewPage {
  title: string;
  scriptPath: string[];
  stylePath: string[];
  body: string;
  /** Extra media sources, e.g. the audio cache folder. */
  allowMedia: boolean;
}

/** Builds webview HTML with a strict Content Security Policy and a per-load script nonce. */
export function buildWebviewHtml(webview: vscode.Webview, extensionUri: vscode.Uri, page: WebviewPage): string {
  const nonce = randomBytes(16).toString("base64");
  const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, ...page.scriptPath));
  const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, ...page.stylePath));
  const media = page.allowMedia ? "media-src " + webview.cspSource + " blob:;" : "";
  const csp = [
    "default-src 'none';",
    "img-src " + webview.cspSource + " https: data:;",
    "style-src " + webview.cspSource + ";",
    "script-src 'nonce-" + nonce + "';",
    "font-src " + webview.cspSource + ";",
    media
  ].join(" ");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="${csp}">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <link rel="stylesheet" href="${styleUri.toString()}">
  <title>${page.title}</title>
</head>
<body>
${page.body}
  <script nonce="${nonce}" src="${scriptUri.toString()}"></script>
</body>
</html>`;
}
