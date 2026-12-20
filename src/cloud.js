// Google sign-in and sync with Firebase (phase 2).
// The device copy (IndexedDB) stays the main copy, so the app keeps working offline.
// When signed in, profile and days are copied to Firestore under users/{uid}/...
// Progress photos and meal photo thumbnails never leave the device.
import { firebaseConfig } from "./firebase-config.js";

let fb = null;          // loaded Firebase modules
let user = null;
let unsubs = [];
const listeners = { user: [], remote: [] };

export const cloudEnabled = () => !!firebaseConfig;
export const currentUser = () => user;
export const onUser = (fn) => listeners.user.push(fn);
export const onRemote = (fn) => listeners.remote.push(fn);

async function loadFirebase() {
  if (fb) return fb;
  const [app, auth, fs] = await Promise.all([
    import("firebase/app"), import("firebase/auth"), import("firebase/firestore"),
  ]);
  const a = app.initializeApp(firebaseConfig);
  const db = fs.initializeFirestore(a, { localCache: fs.persistentLocalCache() });
  fb = { auth: auth.getAuth(a), authMod: auth, db, fs };
  return fb;
}

export async function initCloud(getLocal) {
  if (!cloudEnabled()) return;
  const { auth, authMod } = await loadFirebase();
  authMod.getRedirectResult(auth).catch(() => {});
  authMod.onAuthStateChanged(auth, async (u) => {
    user = u;
    unsubs.forEach((f) => f()); unsubs = [];
    if (u) await startSync(getLocal);
    listeners.user.forEach((f) => f(u));
  });
}

export async function signIn() {
  const { auth, authMod } = await loadFirebase();
  const provider = new authMod.GoogleAuthProvider();
  try { await authMod.signInWithPopup(auth, provider); }
  catch (e) {
    if (e && (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment")) {
      await authMod.signInWithRedirect(auth, provider);
    } else throw e;
  }
}

export async function signOut() {
  const { auth, authMod } = await loadFirebase();
  await authMod.signOut(auth);
}

const clean = (data) => {
  // keep photos on the device only
  if (!data || typeof data !== "object") return data;
  const out = { ...data };
  if (out.meals) out.meals = Object.fromEntries(Object.entries(out.meals).map(([k, m]) => { const { thumb, ...rest } = m; return [k, rest]; }));
  return out;
};

/** Save one item to the cloud (called after every local save). Photos are skipped. */
export async function cloudSave(path, data) {
  if (!user || !fb) return;
  const [kind, id] = path.split("/");
  const { fs, db } = fb;
  if (kind === "photos") return;
  const ref = kind === "app" ? fs.doc(db, "users", user.uid, "app", "profile") : fs.doc(db, "users", user.uid, "days", id);
  await fs.setDoc(ref, { ...clean(data), _at: Date.now() });
}

async function startSync(getLocal) {
  const { fs, db } = fb;
  const uid = user.uid;
  const local = getLocal();
  // 1) upload what this device has that the cloud is missing or has older
  const daysCol = fs.collection(db, "users", uid, "days");
  const [snap, prof] = await Promise.all([fs.getDocs(daysCol), fs.getDoc(fs.doc(db, "users", uid, "app", "profile"))]);
  const remoteDays = Object.fromEntries(snap.docs.map((d) => [d.id, d.data()]));
  for (const [k, v] of Object.entries(local.days || {})) {
    const r = remoteDays[k];
    if (!r || (v._at || 0) > (r._at || 0)) await fs.setDoc(fs.doc(daysCol, k), { ...clean(v), _at: v._at || Date.now() });
  }
  const rp = prof.exists() ? prof.data() : null;
  if (local.profile && (!rp || (local.profile._at || 0) > (rp._at || 0))) {
    await fs.setDoc(fs.doc(db, "users", uid, "app", "profile"), { ...local.profile, _at: local.profile._at || Date.now() });
  }
  // 2) listen for changes from other devices
  unsubs.push(fs.onSnapshot(daysCol, (q) => {
    q.docChanges().forEach((c) => {
      if (c.type !== "removed") listeners.remote.forEach((f) => f("days/" + c.doc.id, c.doc.data()));
    });
  }));
  unsubs.push(fs.onSnapshot(fs.doc(db, "users", uid, "app", "profile"), (d) => {
    if (d.exists()) listeners.remote.forEach((f) => f("app/profile", d.data()));
  }));
}
