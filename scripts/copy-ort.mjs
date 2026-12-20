// Copies the ONNX runtime (the engine that runs the AI model in the browser) into public/ort,
// so the app never needs to download it from another website. Runs before dev and build.
import fs from "node:fs";
const src = new URL("../node_modules/onnxruntime-web/dist/", import.meta.url);
const dst = new URL("../public/ort/", import.meta.url);
fs.mkdirSync(dst, { recursive: true });
let n = 0;
for (const f of fs.readdirSync(src)) {
  if (/^ort-wasm-simd-threaded.*\.(wasm|mjs)$/.test(f)) {
    fs.copyFileSync(new URL(f, src), new URL(f, dst));
    n++;
  }
}
console.log(`Copied ${n} runtime files to public/ort`);
