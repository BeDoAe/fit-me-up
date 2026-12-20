// Local storage layer (phase 1). Everything is kept on this device in IndexedDB.
// Phase 2 adds Firebase sync behind the same functions.
const DB_NAME = "fit-me-up";
const STORE = "kv";
let dbp = null;

function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

async function tx(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const s = t.objectStore(STORE);
    const out = fn(s);
    t.oncomplete = () => resolve(out && "result" in out ? out.result : undefined);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

export const put = (key, value) => tx("readwrite", (s) => s.put(value, key));
export const del = (key) => tx("readwrite", (s) => s.delete(key));

/** Load everything: { profile, days: {date: day}, photos: {id: photo} } */
export async function loadAll() {
  const db = await open();
  const data = { profile: null, days: {}, photos: {} };
  await new Promise((resolve, reject) => {
    const t = db.transaction(STORE, "readonly");
    const req = t.objectStore(STORE).openCursor();
    req.onsuccess = () => {
      const c = req.result;
      if (!c) return resolve();
      const k = String(c.key);
      if (k === "profile") data.profile = c.value;
      else if (k.startsWith("day:")) data.days[k.slice(4)] = c.value;
      else if (k.startsWith("photo:")) data.photos[k.slice(6)] = c.value;
      c.continue();
    };
    req.onerror = () => reject(req.error);
  });
  // One-time move from the older localStorage format
  if (!data.profile && !Object.keys(data.days).length) {
    try {
      const old = JSON.parse(localStorage.getItem("fit") || "null");
      const oldPhotos = JSON.parse(localStorage.getItem("fitPhotos") || "null");
      if (old || oldPhotos) {
        await importAll({ profile: old?.profile, days: old?.days, photos: oldPhotos });
        return loadAll();
      }
    } catch (e) { /* ignore */ }
  }
  return data;
}

/** Save under the same paths the app uses: "app/profile", "days/2026-12-20", "photos/p123" */
export function persistPath(path, value) {
  if (path === "app/profile") return put("profile", value);
  const [kind, id] = path.split("/");
  if (kind === "days") return put("day:" + id, value);
  if (kind === "photos") return value == null ? del("photo:" + id) : put("photo:" + id, value);
  return Promise.reject(new Error("Unknown path " + path));
}

export async function importAll({ profile, days, photos }) {
  if (profile) await put("profile", profile);
  for (const [k, v] of Object.entries(days || {})) await put("day:" + k, v);
  for (const [k, v] of Object.entries(photos || {})) await put("photo:" + k, v);
}

export async function exportAll() {
  const d = await loadAll();
  return { app: "fit-me-up", version: 1, exportedAt: new Date().toISOString(), ...d };
}

/** Ask the browser not to clear our data when space is low */
export async function keepData() {
  try { return navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; }
  catch (e) { return false; }
}
