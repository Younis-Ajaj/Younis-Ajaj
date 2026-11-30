// Bundles the on-device AI worker and copies the ONNX Runtime files it needs into ../docs.
// Run after `npm install`:  node tools/build_ai.mjs   (then `python3 build_web.py`)
import { build } from "esbuild";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const docs = join(root, "..", "docs");
const nm = join(root, "node_modules");
const tjsDir = join(nm, "@huggingface", "transformers");

await build({
  entryPoints: [join(root, "ai", "worker.js")],
  outfile: join(docs, "js", "ai-worker.js"),
  bundle: true, format: "esm", platform: "browser", target: "es2022",
  minify: true, legalComments: "none", logLevel: "warning",
});

// the ONNX Runtime that Transformers.js itself depends on (nested copy first, then the hoisted one)
const ortPkgDir = [join(tjsDir, "node_modules", "onnxruntime-web"), join(nm, "onnxruntime-web")].find(existsSync);
const ortDist = join(ortPkgDir, "dist");
const ortDir = join(docs, "vendor", "ort");
mkdirSync(ortDir, { recursive: true });
for (const f of ["ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm", "ort-wasm-simd-threaded.asyncify.mjs", "ort-wasm-simd-threaded.asyncify.wasm"]) {
  copyFileSync(join(ortDist, f), join(ortDir, f));
}
const tjsPkg = JSON.parse(readFileSync(join(tjsDir, "package.json"), "utf8"));
const ortPkg = JSON.parse(readFileSync(join(ortDist, "..", "package.json"), "utf8"));
// onnxruntime-web declares "MIT" in package.json but ships no LICENSE file; this is ONNX Runtime's licence text
writeFileSync(join(ortDir, "onnxruntime-LICENSE.txt"), `MIT License

Copyright (c) Microsoft Corporation

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`);
copyFileSync(join(tjsDir, "LICENSE"), join(docs, "vendor", "transformers-LICENSE.txt"));
writeFileSync(join(ortDir, "VERSIONS.txt"), `@huggingface/transformers ${tjsPkg.version} (Apache-2.0)\nonnxruntime-web ${ortPkg.version} (MIT)\n`);
console.log("ai worker built:", tjsPkg.version, "/ onnxruntime-web", ortPkg.version);
