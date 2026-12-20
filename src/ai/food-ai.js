// On-device food recognition. Everything runs in the browser; nothing is sent to a server.
// Model: MobileCLIP S0 image encoder, half precision (about 22 MB, served with the app).
// The 8-bit version is smaller but its answers were close to random in testing, so it is not used.
// The food names were turned into vectors ahead of time (scripts/build-food-embeddings.mjs).
import { FOOD_DB } from "./foods.js";
import LABELS from "./food-embeddings.json";

let ready = null;

async function load(onStatus) {
  if (ready) return ready;
  ready = (async () => {
    onStatus?.("Loading the food model on your device (first time only)…");
    const T = await import("@huggingface/transformers");
    const base = new URL("./", location.href).href;
    // Use the model files hosted next to the app if they are there (this PC, or a host you set up yourself).
    // Otherwise fetch them once from Hugging Face and keep them in the browser, so the weights are not
    // redistributed from this repository. Some hosts answer a missing file with a web page, so check the type.
    const hasLocal = await fetch(base + "models/" + LABELS.model + "/config.json")
      .then((r) => r.ok && !/html/i.test(r.headers.get("content-type") || ""))
      .catch(() => false);
    T.env.allowLocalModels = hasLocal;
    T.env.allowRemoteModels = !hasLocal;
    T.env.localModelPath = base + "models/";
    T.env.backends.onnx.wasm.wasmPaths = base + "ort/";
    const [processor, model] = await Promise.all([
      T.AutoProcessor.from_pretrained(LABELS.model),
      T.CLIPVisionModelWithProjection.from_pretrained(LABELS.model, { dtype: "fp16", device: "wasm" }),
    ]);
    return { T, processor, model };
  })();
  ready.catch(() => { ready = null; });
  return ready;
}

/** Recognise food in a photo. Returns the top matches: [{food, score}] and whether it looks like food. */
export async function recognise(file, onStatus) {
  const { T, processor, model } = await load(onStatus);
  onStatus?.("Looking at your plate…");
  const image = await T.RawImage.fromBlob(file);
  const inputs = await processor(image);
  const { image_embeds } = await model(inputs);
  const v = Array.from(image_embeds.data);
  const n = Math.hypot(...v);
  const sims = LABELS.vectors.map((w) => w.reduce((s, x, i) => s + x * v[i], 0) / n);
  // softmax with CLIP's usual temperature
  const logits = sims.map((s) => s * 100);
  const max = Math.max(...logits);
  const exps = logits.map((l) => Math.exp(l - max));
  const total = exps.reduce((a, b) => a + b, 0);
  const ranked = LABELS.ids
    .map((id, i) => ({ id, score: exps[i] / total }))
    .sort((a, b) => b.score - a.score);
  const notFood = ranked[0].id.startsWith("not_food");
  const byId = Object.fromEntries(FOOD_DB.map((f) => [f[0], f]));
  const matches = ranked
    .filter((r) => byId[r.id])
    .slice(0, 5)
    .map((r) => {
      const f = byId[r.id];
      return { id: f[0], name: f[2], portion: f[3], kcal: f[4], protein: f[5], carbs: f[6], fat: f[7], fast: f[8], score: r.score };
    });
  return { notFood, matches };
}

/** Start downloading the model early (for example when the Food tab opens). */
export function warmUp() { load().catch(() => {}); }
