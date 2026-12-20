# Fit Me Up

A personal weight-loss app: meals and calories, weight and body measures, gym plans, fasting
windows and the Coptic Orthodox fasting calendar. It runs fully in the browser, works offline,
installs to the phone home screen, and needs no Claude account.

## Run it on your PC

```powershell
cd D:\Projects\fit-me-up
npm install        # first time only
npm run dev        # opens on http://127.0.0.1:5173
```

Build the files to publish: `npm run build` (output in `dist/`), then `npm run preview` to check it.

## Where the code is

| Path | What it holds |
|---|---|
| `index.html` | The screens (Today, Food, Fasting, Gym, Progress, Profile) |
| `src/styles.css` | Navy theme, light/dark mode, phone and desktop layouts |
| `src/app.js` | App logic: targets, food list, menus, Coptic calendar, gym sessions, charts |
| `src/store.js` | Saves everything on the device (IndexedDB), backup export/import |
| `src/main.js` | Entry point: fonts, styles, app |
| `public/icons/` | Home-screen icons |
| `PLAN.md` | The build plan and phases |

## Your data

Everything is stored on the device you use, in the browser. Use **Profile → Download backup**
now and then. Backup files are ignored by Git, so they never go to GitHub.

## Phases

1. ✅ Core app offline
2. 🟡 Google sign-in and sync with Firebase: code ready (`src/cloud.js`, `firestore.rules`), switched on once `src/firebase-config.js` holds the project's config
3. ✅ On-device food photo recognition (`src/ai/`): MobileCLIP S0 image model, half precision, ~22 MB, served from `public/models`. Food list and nutrition in `src/ai/foods.js`; after editing it run `npm run ai:labels`
4. Body measures from photos
5. Publish online for free (Firebase Hosting, `firebase.json`)

## Restore your data from the old Claude app

Profile → Restore a backup → pick `fit-me-up-backup-from-claude-app.json` in this folder.
