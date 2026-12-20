// Typical weights for the portion listed in foods.js, plus household measures.
// g = grams in the listed portion. m = [[measure name, grams per measure], ...].
// These are typical values, NOT lab values: a home plate varies. When you weigh your food, type the grams and
// the app uses yours. Source of each value: rounded from common food composition tables and the portion
// text in foods.js; to be replaced by measured values (see docs, NFR-ACY-01).
export const MEAS = {
  koshari: { g: 400, m: [["cup", 200]] },
  foul: { g: 140, m: [["serving spoon", 28]] },
  taameya: { g: 60, m: [["piece", 20]] },
  bread: { g: 95, m: [["loaf", 95], ["half loaf", 47]] },
  molokhia: { g: 250, m: [["cup", 240]] },
  mahshi: { g: 450, m: [["piece", 75]] },
  fattah: { g: 450, m: [["cup", 200]] },
  lentil_soup: { g: 300, m: [["cup", 240]] },
  bessara: { g: 250, m: [["cup", 240]] },
  hummus: { g: 65, m: [["tbsp", 16]] },
  baba_ghanoush: { g: 70, m: [["tbsp", 17]] },
  tahini: { g: 50, m: [["tbsp", 17]] },
  green_salad: { g: 250, m: [["cup", 50]] },
  rice: { g: 190, m: [["cup", 190], ["tbsp", 12]] },
  pasta: { g: 300, m: [["cup", 140]] },
  bechamel: { g: 220, m: [["piece", 220]] },
  okra: { g: 300, m: [["cup", 240]] },
  peas: { g: 300, m: [["cup", 240]] },
  spinach: { g: 250, m: [["cup", 240]] },
  moussaka: { g: 300, m: [["cup", 240]] },
  oven_potatoes: { g: 300, m: [["cup", 150]] },
  fries: { g: 115, m: [["handful", 30]] },
  sweet_potato: { g: 200, m: [["potato", 200]] },
  corn: { g: 140, m: [["cob", 140]] },
  grilled_chicken: { g: 150, m: [["palm-sized piece", 100]] },
  chicken_quarter: { g: 180, m: [["quarter", 180]] },
  fried_chicken: { g: 180, m: [["piece", 90]] },
  shawarma: { g: 250, m: [["sandwich", 250]] },
  kofta: { g: 160, m: [["piece", 40]] },
  steak: { g: 150, m: [["palm-sized piece", 100]] },
  liver: { g: 150, m: [["palm-sized piece", 100]] },
  burger: { g: 250, m: [["burger", 250]] },
  pizza: { g: 200, m: [["slice", 100]] },
  grilled_fish: { g: 200, m: [["fillet", 150]] },
  fried_fish: { g: 200, m: [["fillet", 150]] },
  tuna: { g: 120, m: [["can", 120]] },
  shrimp: { g: 150, m: [["cup", 145]] },
  sardines: { g: 120, m: [["can", 120]] },
  boiled_eggs: { g: 100, m: [["egg", 50]] },
  fried_eggs: { g: 110, m: [["egg", 55]] },
  areesh: { g: 100, m: [["tbsp", 15]] },
  white_cheese: { g: 50, m: [["matchbox piece", 30]] },
  yogurt: { g: 200, m: [["cup", 200], ["tbsp", 15]] },
  oatmeal: { g: 300, m: [["cup", 240]] },
  cornflakes: { g: 250, m: [["cup", 240]] },
  feteer: { g: 130, m: [["quarter pie", 130]] },
  croissant: { g: 70, m: [["piece", 70]] },
  banana: { g: 118, m: [["banana", 118]] },
  apple: { g: 150, m: [["apple", 150]] },
  orange: { g: 130, m: [["orange", 130]] },
  mandarin: { g: 150, m: [["mandarin", 75]] },
  guava: { g: 100, m: [["guava", 100]] },
  strawberries: { g: 150, m: [["cup", 150]] },
  dates: { g: 72, m: [["date", 24]] },
  pomegranate: { g: 90, m: [["half", 90]] },
  watermelon: { g: 300, m: [["cup", 150]] },
  mango: { g: 165, m: [["cup", 165]] },
  grapes: { g: 150, m: [["cup", 150]] },
  termis: { g: 100, m: [["small cup", 100]] },
  peanuts: { g: 25, m: [["small handful", 25]] },
  seeds: { g: 30, m: [["small cup", 30]] },
  popcorn: { g: 24, m: [["cup", 8]] },
  chips: { g: 30, m: [["small bag", 30]] },
  basbousa: { g: 90, m: [["piece", 90]] },
  konafa: { g: 110, m: [["piece", 110]] },
  rice_pudding: { g: 200, m: [["cup", 200]] },
  cake: { g: 90, m: [["slice", 90]] },
  chocolate: { g: 40, m: [["bar", 40]] },
  tea: { g: 240, m: [["cup", 240]] },
  coffee: { g: 240, m: [["cup", 240]] },
  soda: { g: 330, m: [["can", 330]] },
  juice: { g: 250, m: [["glass", 250]] },
  pickles: { g: 50, m: [["few pieces", 50]] },
};

const FR = [[0.25, "¼"], [0.5, "½"], [0.75, "¾"]];
function num(x) {
  const w = Math.floor(x), f = x - w;
  let best = null, d = 1;
  for (const [v, s] of [[0, ""], ...FR, [1, ""]]) { const e = Math.abs(f - v); if (e < d) { d = e; best = [v, s]; } }
  const whole = best[0] === 1 ? w + 1 : w;
  const s = best[1];
  return (whole ? String(whole) : "") + s || "0";
}
function plural(w) {
  if (/(tbsp|tsp)$/.test(w)) return w;
  if (/loaf$/.test(w)) return w.replace(/loaf$/, "loaves");
  if (/half$/.test(w)) return w.replace(/half$/, "halves");
  if (/(ch|sh|s|x|o)$/.test(w)) return w + "es";
  return w + "s";
}
/** "about 1½ cups" style text for an amount in grams, or "" if there is no measure for the food. */
export function household(id, grams) {
  const e = MEAS[id];
  if (!e || !(grams > 0)) return "";
  const parts = e.m.slice(0, 2).map(([label, g]) => {
    const n = grams / g;
    if (n < 0.2) return "";
    const t = num(n);
    return t + " " + (n > 1.25 ? plural(label) : label);
  }).filter(Boolean);
  return parts.length ? "about " + parts.join(", or ") : "";
}
