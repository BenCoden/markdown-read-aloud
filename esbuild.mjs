// Build script: one bundle for the extension host, one per webview, and optional unit-test bundles.
import * as esbuild from "esbuild";
import { globSync } from "glob";
import { rmSync } from "node:fs";

const args = new Set(process.argv.slice(2));
const production = args.has("--production");
const watch = args.has("--watch");
const tests = args.has("--tests");

const shared = {
  bundle: true,
  minify: production,
  sourcemap: !production,
  logLevel: "info"
};

const builds = [
  {
    ...shared,
    entryPoints: ["src/extension.ts"],
    outfile: "dist/extension.js",
    platform: "node",
    format: "cjs",
    target: "node20",
    external: ["vscode"]
  },
  {
    ...shared,
    entryPoints: {
      "reader/main": "webview/reader/main.ts",
      "settings/main": "webview/settings/main.ts"
    },
    outdir: "dist/webview",
    platform: "browser",
    format: "iife",
    target: "chrome120",
    loader: { ".css": "css" }
  }
];

if (tests) {
  builds.push({
    ...shared,
    entryPoints: globSync("test/unit/**/*.test.ts"),
    outdir: "out/test/unit",
    outbase: "test/unit",
    platform: "node",
    format: "cjs",
    target: "node20",
    external: ["vscode", "mocha"]
  });
}

async function run() {
  if (production) {
    rmSync("dist", { recursive: true, force: true });
  }
  if (watch) {
    for (const options of builds) {
      const context = await esbuild.context(options);
      await context.watch();
    }
    return;
  }
  for (const options of builds) {
    await esbuild.build(options);
  }
}

run().catch(function onError(error) {
  console.error(error);
  process.exit(1);
});
