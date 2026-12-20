// Link between this app and your own PC (the FitMeUp .NET API with its SQL Server database).
// The copy on this device stays the main copy, so the app keeps working offline.
// When linked, the profile and every day (meals, weight, workouts, water) are copied to the PC
// and come back from it when you change something on another device.
// Body progress photos stay on the device. Meal photo thumbnails go with the day.
//
// Same functions as the old Firebase module, so the rest of the app did not have to change.
const LINK = "fitmeup.link";          // { base, token, exp, email, name }
const PULLED = "fitmeup.sync.pulled"; // server time (ms) of the last pull
const PUSHED = "fitmeup.sync.pushed"; // device time (ms) up to which everything was pushed
const OVERLAP_MS = 2000;              // pull a little earlier than the cursor; merging by edit time makes repeats harmless
const POLL_MS = 20000;
const BATCH = 100;

const listeners = { user: [], remote: [] };
let link = readLink();
let user = null;
let served = false;       // true when this page itself comes from the PC app
let getLocal = () => ({});
let timer = null;
let busy = false;

export const cloudEnabled = () => true;
export const currentUser = () => user;
export const onUser = (fn) => listeners.user.push(fn);
export const onRemote = (fn) => listeners.remote.push(fn);

const isLocalHost = (h) => h === "localhost" || h === "127.0.0.1" || h === "[::1]" || h === "::1";

/** What the Profile page needs to know. */
export const linkState = () => ({
  linked: !!user,
  served,                                   // the page comes from the PC app
  onPc: served && isLocalHost(location.hostname), // this is the PC's own browser
  address: link ? new URL(link.base).host : "",
});

function readLink() {
  try { return JSON.parse(localStorage.getItem(LINK) || "null"); } catch { return null; }
}
function saveLink(l) {
  link = l;
  if (l) localStorage.setItem(LINK, JSON.stringify(l)); else localStorage.removeItem(LINK);
}
const num = (k) => Number(localStorage.getItem(k) || 0);
const setUser = (u) => { user = u; listeners.user.forEach((f) => f(u)); };

function normalizeBase(raw) {
  let b = String(raw || "").trim();
  if (!b) return served ? location.origin : "";
  if (!/^https?:\/\//i.test(b)) b = "http://" + b;
  return b.replace(/\/+$/, "");
}

async function call(path, { method = "GET", body, base = link && link.base, token = link && link.token } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: "Bearer " + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401 && token) { unlink(); throw new Error("The link to your PC expired. Link it again."); }
  if (!res.ok) {
    let msg = "";
    try { msg = (await res.json()).title || ""; } catch { /* not json */ }
    throw new Error(msg || "The PC said no (" + res.status + ").");
  }
  return res.status === 204 ? null : res.json();
}

function adopt(auth, base) {
  saveLink({ base, token: auth.accessToken, exp: auth.expiresAtUtc, email: auth.user && auth.user.email, name: auth.user && auth.user.displayName });
  setUser({ email: link.email, displayName: link.name });
}

async function detectServed() {
  try {
    const res = await fetch(new URL("health", location.href), { cache: "no-store" });
    if (!res.ok || !(res.headers.get("content-type") || "").includes("json")) return false;
    return (await res.json()).status === "ok";
  } catch { return false; }
}

/** Start: find out whether this page comes from the PC app, sign in if we can, then sync. */
export async function initCloud(local) {
  getLocal = local;
  served = await detectServed();
  if (served && isLocalHost(location.hostname)) {
    // The PC's own browser: no code needed. The server only allows this for requests that really come from this PC.
    try {
      adopt(await call("/auth/local", { method: "POST", base: location.origin, token: null }), location.origin);
    } catch { /* keep an older link if there is one */ }
  } else if (served && !link) {
    // A phone that opened the PC address: it must pair with a code.
  }
  if (link) {
    setUser({ email: link.email, displayName: link.name });
    start();
  } else {
    setUser(null);
  }
}

/** Phone: trade the code shown on the PC for access. */
export async function linkWithCode({ base, code }) {
  const b = normalizeBase(base);
  if (!b) throw new Error("Type the address of your PC, for example http://192.168.1.20:5277");
  if (location.protocol === "https:" && b.startsWith("http:") && !isLocalHost(new URL(b).hostname)) {
    throw new Error("This page is secure (https) and cannot talk to a plain http address. Open your PC address in the phone's browser instead and link there.");
  }
  if (!String(code || "").trim()) throw new Error("Type the 6-digit code shown on your PC.");
  let auth;
  try {
    auth = await call("/auth/pair", { method: "POST", base: b, token: null, body: { code: String(code).trim() } });
  } catch (e) {
    if (e instanceof TypeError) throw new Error("Could not reach your PC at " + b + ". Is the PC app running and the phone on the same Wi-Fi?");
    throw new Error("The code is wrong or has expired. Ask your PC for a new one.");
  }
  adopt(auth, b);
  start();
}

/** PC: make a one-time code and list the addresses a phone can use. */
export const startPairing = () => call("/auth/pair/start", { method: "POST" });

export async function signOut() {
  stop();
  unlink();
}

function unlink() {
  stop();
  saveLink(null);
  localStorage.removeItem(PULLED);
  localStorage.removeItem(PUSHED);
  if (user) setUser(null);
}

// ---- documents ----

const kindOf = (path) => {
  if (path === "app/profile") return { kind: "Profile", key: "profile" };
  const [k, id] = path.split("/");
  return k === "days" ? { kind: "Day", key: id } : null; // body photos stay on the device
};
const toDoc = (path, data) => {
  const k = kindOf(path);
  return k && data && typeof data === "object" ? { ...k, json: JSON.stringify(data), updatedAtMs: data._at || Date.now() } : null;
};
const pathOf = (d) => (d.kind === "Profile" ? "app/profile" : "days/" + d.key);

/** Save one item to the PC (called after every local save). */
export async function cloudSave(path, data) {
  if (!link) return;
  const doc = toDoc(path, data);
  if (doc) await call("/sync", { method: "POST", body: { documents: [doc] } });
}

async function pull() {
  const since = Math.max(0, num(PULLED) - OVERLAP_MS);
  const res = await call("/sync?since=" + since);
  for (const d of res.documents) {
    let data;
    try { data = JSON.parse(d.json); } catch { continue; }
    listeners.remote.forEach((f) => f(pathOf(d), data));
  }
  localStorage.setItem(PULLED, String(res.serverTimeMs));
}

async function pushNewer() {
  const since = num(PUSHED);
  const local = getLocal() || {};
  const docs = [];
  const p = toDoc("app/profile", local.profile);
  if (p && p.updatedAtMs > since) docs.push(p);
  for (const [k, v] of Object.entries(local.days || {})) {
    const d = toDoc("days/" + k, v);
    if (d && d.updatedAtMs > since) docs.push(d);
  }
  for (let i = 0; i < docs.length; i += BATCH) {
    await call("/sync", { method: "POST", body: { documents: docs.slice(i, i + BATCH) } });
  }
}

async function syncNow() {
  if (!link || busy) return;
  busy = true;
  const startedAt = Date.now();
  try {
    await pull();
    await pushNewer();
    localStorage.setItem(PUSHED, String(startedAt));
  } catch (e) {
    console.warn("sync:", e && e.message);
  } finally {
    busy = false;
  }
}

function start() {
  stop();
  syncNow();
  timer = setInterval(() => { if (document.visibilityState === "visible") pull().catch(() => {}); }, POLL_MS);
  addEventListener("online", syncNow);
  document.addEventListener("visibilitychange", onVisible);
}
function onVisible() { if (document.visibilityState === "visible") syncNow(); }
function stop() {
  clearInterval(timer);
  timer = null;
  removeEventListener("online", syncNow);
  document.removeEventListener("visibilitychange", onVisible);
}
