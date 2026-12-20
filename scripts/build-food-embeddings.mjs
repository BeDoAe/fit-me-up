// Run once on the PC (npm run ai:labels) after changing src/ai/foods.js.
// It turns each food name into a vector with MobileCLIP's text model, so the phone only needs
// the image model (about 22 MB) to recognise food.
import fs from "node:fs";
import { AutoTokenizer, CLIPTextModelWithProjection } from "@huggingface/transformers";
import { FOOD_DB, NOT_FOOD } from "../src/ai/foods.js";

const MODEL = "Xenova/mobileclip_s0";
const tokenizer = await AutoTokenizer.from_pretrained(MODEL);
const model = await CLIPTextModelWithProjection.from_pretrained(MODEL, { dtype: "fp32" });

const prompts = [
  ...FOOD_DB.map((f) => `a photo of ${f[1]}, a type of food`),
  ...NOT_FOOD.map((t) => `a photo of ${t}`),
];
const inputs = tokenizer(prompts, { padding: "max_length", truncation: true });
const { text_embeds } = await model(inputs);
const [n, dim] = text_embeds.dims;
const data = text_embeds.data;
const out = [];
for (let i = 0; i < n; i++) {
  const v = Array.from(data.slice(i * dim, (i + 1) * dim));
  const norm = Math.hypot(...v);
  out.push(v.map((x) => +(x / norm).toFixed(5)));
}
fs.writeFileSync(
  new URL("../src/ai/food-embeddings.json", import.meta.url),
  JSON.stringify({ model: MODEL, dim, ids: [...FOOD_DB.map((f) => f[0]), ...NOT_FOOD.map((_, i) => "not_food_" + i)], vectors: out })
);
console.log(`Saved ${n} label vectors (${dim} numbers each).`);
