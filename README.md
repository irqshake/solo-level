# SOLO LEVEL

A local-first personal leveling system — goals, daily tasks, focus sessions, streaks, ranks, and an honest failure ledger — with optional **Google Sign-In**, **Firestore progress sync**, and an **Add Friends** feature.

Everything works offline and stores data in your browser first. Cloud features are optional and only switch on once you paste your own free Firebase project keys into `firebase-config.js`.

---

## Live deployment (already set up)

| Item | Value |
| --- | --- |
| Live app (GitHub Pages) | <https://irqshake.github.io/solo-level/> |
| Repository | <https://github.com/irqshake/solo-level> (branch `main`, folder `/ (root)`) |
| Firebase project | `solo-level-9adaf` (Spark plan, project name `SOLO LEVEL`) |
| Firestore database | `(default)`, location `asia-south1` (Mumbai), production mode, `firestore.rules` published |
| Google sign-in | Enabled, public-facing name `SOLO LEVEL`, support email set |
| Authorized domains | `localhost`, `solo-level-9adaf.firebaseapp.com`, `solo-level-9adaf.web.app`, `irqshake.github.io` |
| Web app config | Filled in `firebase-config.js` (keys are public by design) |

Google sign-in, progress sync, and friend codes were verified against this real project on both `http://localhost:8080` and <https://irqshake.github.io/solo-level/>. The Firebase parts of Part 1–4 below are already done; keep them as a reference or if you ever recreate the project.

---

## Files

| File | Purpose |
| --- | --- |
| `index.html` | The entire app (UI, styles, logic). Open this file or serve it as your site root. |
| `cloud.js` | Firebase bridge (ES module): Google sign-in, Firestore reads/writes, realtime friend listeners. Loaded after the app. |
| `firebase-config.js` | Your Firebase web keys. Placeholder values keep the app in local-only mode. |
| `firestore.rules` | Security rules to paste into the Firebase console. |
| `README.md` | This guide. |

You can run the app with no setup at all — just open `index.html`. Friends and sync stay disabled until the steps below are done.

---

## What gets shared (privacy)

- **Private (your Google account only):** your full ledger — goals, tasks, focus sessions, journal/failure records, settings. Stored in Firestore at `progress/{uid}`, minus attached failure photos. Photos are never uploaded (they stay in this browser) to keep the database free and within limits.
- **Visible to accepted friends (and the other side of a pending request):** display name, Google avatar, level, rank, XP, streak, this week's focus minutes, this week's completed tasks, goals completed.
- **Never visible to friends:** goals, tasks, session history, failure records, notes, settings.

---

## Part 1 — Create the Firebase project (about 5 minutes)

1. Go to <https://console.firebase.google.com> and sign in with your Google account.
2. Click **Create a project** (or **Add project**).
   - Name it anything, e.g. `solo-level`.
   - Google Analytics is **not required** — you can disable it.
   - Stay on the **Spark (free)** plan. This app needs nothing else.
3. Once the project opens, click the **gear icon → Project settings**.
4. Scroll to **Your apps** and click the **Web** icon (`</>`).
   - App nickname: `SOLO LEVEL` (anything).
   - Do **not** tick Firebase Hosting (we use GitHub Pages).
   - Click **Register app**.
5. Firebase shows a `firebaseConfig` object. Keep this tab open — you'll copy these values in Part 4.
6. Under **Project settings → General**, set a **Public-facing name** (e.g. `SOLO LEVEL`) and a support email, then **Save**. This is the name shown on the Google sign-in screen.

### Enable Google Sign-In

1. In the left menu go to **Build → Authentication** (or **Security → Authentication**).
2. Click **Get started**.
3. Open the **Sign-in method** tab → **Add new provider** → **Google**.
4. Toggle **Enable** on.
5. Choose a **Project support email** and click **Save**.
6. Open the **Settings** tab → **Authorized domains**. You should see:
   - `localhost` (already there — needed for local testing)
   - `<your-project-id>.firebaseapp.com` (already there)

   Add your GitHub Pages domain here once you know it (Part 6), e.g. `yourname.github.io`. Use only the hostname — no `https://`, no slashes, no repository path.

### Create the Firestore database

1. In the left menu go to **Build → Firestore Database**.
2. Click **Create database**.
3. Choose **Production mode** (we'll paste rules that allow exactly what's needed).
4. Pick a location close to you (e.g. `asia-south1` for India, `nam5` for the US). This cannot be changed later, so pick sensibly. Click **Create**.
5. Once the database is ready, open the **Rules** tab.
6. Delete the default rules, paste the entire contents of `firestore.rules` from this folder, and click **Publish**.

> If you skip publishing the rules, sign-in works but syncing and friends fail with "permission-denied" errors.

---

## Part 2 — Add your keys to `firebase-config.js`

Open `firebase-config.js` and replace the placeholder values with the ones from **Project settings → Your apps → SDK setup and configuration → Config**:

```js
window.FIREBASE_CONFIG = {
  apiKey: "AIza...your-key",
  authDomain: "solo-level-xxxxx.firebaseapp.com",
  projectId: "solo-level-xxxxx",
  storageBucket: "solo-level-xxxxx.appspot.com",
  messagingSenderId: "123456789012",
  appId: "1:123456789012:web:abc123def456"
};
```

Save the file and reload the page.

- These keys are **public by design** (every Firebase web app ships them in its source). Security comes from the Firestore rules and the Authorized domains list, not from hiding these keys.
- Do **not** add a service-account JSON, Admin SDK key, or any other secret to these files.
- As long as the values start with `YOUR_`, the app treats cloud features as "not configured" and stays local-only.

---

## Part 3 — Try it locally

Plain `file://` works for the local-only app, but Google Sign-In and ES modules need a proper web origin, so serve the folder:

```powershell
# from the Solo-Levelling folder (any static server works)
npx serve .
# or
python -m http.server 8080
```

Then open <http://localhost:8080> (use `localhost`, not `127.0.0.1` — `localhost` is already in Firebase's authorized domains).

1. Complete (or skip) onboarding.
2. Click **Sign in with Google** in the sidebar (or **Continue with Google** in Settings → Account & sync / the Friends view).
3. Sign in. On first link, your progress uploads automatically and the status becomes **Synced**.
4. Open the **Friends** tab (in the sidebar, or the mobile bottom bar) to see your friend code like `SOLO-7K2Q`.
5. At the top of Settings → **Account & sync** you can **Sync now**, **Sign out**, or **Delete cloud progress**.

---

## Part 4 — Put it on GitHub Pages (free hosting)

This folder is not a git repository yet. From the folder:

```powershell
git init
git add index.html cloud.js firebase-config.js firestore.rules README.md
git commit -m "SOLO LEVEL with cloud sync and friends"
```

Create an empty **public** repository on GitHub (e.g. `solo-level`), then connect and push:

```powershell
git branch -M main
git remote add origin https://github.com/<your-username>/solo-level.git
git push -u origin main
```

Then enable Pages:

1. On GitHub open the repository → **Settings → Pages**.
2. Under **Build and deployment**:
   - **Source:** `Deploy from a branch`
   - **Branch:** `main`, folder `/ (root)`
3. Click **Save** and wait a minute or two. The page will show the URL, usually:

   ```
   https://<your-username>.github.io/solo-level/
   ```

4. Open that URL once to confirm the app loads.

### Finish wiring up auth for the live site

1. Go back to Firebase Console → **Authentication → Settings → Authorized domains**.
2. Click **Add domain** and enter `<your-username>.github.io` (just the hostname, no `https://`, no repo path). Save.
3. Open your live GitHub Pages URL → sign in with Google → make sure status shows **Synced**.

> If you later use a custom domain, add that domain to Authorized domains too. If you rename your GitHub username or repository, add the new hostname (the hostname is `username.github.io`; repo name is part of the path, so only the username matters).

### Updating the site later

```powershell
git add -A
git commit -m "Update app"
git push
```

GitHub Pages redeploys automatically within a minute or so.

---

## Part 5 — Test sync and friends end to end

**Sync across devices**

1. Sign in on your computer, log some focus or create a goal, wait for **Synced** (about 1.5 seconds after your last change).
2. Open the site on your phone (or another browser), complete/skip onboarding, sign in with the **same Google account**.
3. Since the device has no progress yet, it loads your cloud ledger automatically.
4. If a browser has its own progress and has never been linked to that Google account before, a **"Two progress records found"** dialog lets you choose **Use cloud progress** or **Keep this device's progress**. Once a browser is linked to an account, reloads and later sign-ins don't ask again: it loads the latest cloud copy, and any edits made offline or while signed out are pushed up automatically. The choice is remembered per account.

**Friends**

1. Sign in as your first Google account (Account A) → Friends tab → copy your friend code or invite link.
2. Sign in as Account B (use a second Google account — e.g. an incognito window or a different browser profile). You can open Account A's invite link, which prefills the code, or paste the code under **Add a friend** → **Send request**.
3. Account A sees a badge on **Friends**; open it and click **Accept**.
4. Both accounts now see each other's level, rank, XP, streak, weekly focus, and goals completed. Use **Remove** to unfriend.
5. **Decline** removes an incoming request; **Cancel** withdraws an outgoing one.

**What is expected to stay local**

- Attached failure photos are stripped before upload and re-attached to matching failure records by id when remote progress arrives. They do not travel between devices.

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| "Google sign-in is not enabled yet" (`operation-not-allowed`) | Enable the Google provider under Authentication → Sign-in method. |
| "This domain is not authorized" (`unauthorized-domain`) | Add `localhost` (for local) or `<username>.github.io` (for live) under Authentication → Settings → Authorized domains. |
| "Firebase refused the action" (`permission-denied`) | Make sure you pasted and **published** `firestore.rules` on the Firestore **Rules** tab, and that you created the Firestore database (not Realtime Database). |
| "The Firebase config looks wrong" | Re-copy the config object into `firebase-config.js` — check `apiKey`, `projectId`, `appId`, `authDomain`. |
| Sign-in popup blocked | Allow popups for the site, or open the site directly in a new tab (not inside a restricted in-app browser). |
| Cloud panel says "not configured yet" | `firebase-config.js` still has `YOUR_...` placeholders, or the file isn't loading. Check the browser console/Network tab. |
| Changed `firestore.rules` but friends still fail | Click **Publish** in the Rules tab; rules take a few seconds to deploy. |
| "Too large to sync" toast | Your ledger JSON exceeded about 850 KB (Firestore's document limit is 1 MiB). Failure images are already excluded — export a backup and trim old journal entries, or keep using the app locally. |
| Sync status shows "Offline" | Changes are saved on the device and pushed automatically when you reconnect. |

### Quick sanity checks

- Open the browser console on the page. On load you should see no errors when everything is configured.
- In Firebase Console → Firestore Database → Data, after first sign-in you should see:
  - `progress/{your-uid}` with `stateJson`, `updatedAt`, `deviceId`
  - `users/{your-uid}` with your public stats and `friendCode`
  - `friendCodes/SOLO-XXXX` → `{ uid }`
  - `friendRequests/...` while a request is pending
  - `friendships/...` once accepted

---

## How it works (for the curious)

- **State storage:** the whole app state is saved as a JSON **string** in `progress/{uid}.stateJson` (avoids Firestore's dotted/reserved key restrictions). Failure images are excluded.
- **Sync policy:** last-write-wins whole-state sync. Writes are debounced ~1.4 s after local changes. Each browser has a random `deviceId`; snapshots from your own device update the "Synced" status without re-applying. Snapshots from another device replace local state and re-render. This browser remembers which account it is linked to (`linkedUid`) plus a fingerprint of the last synced payload, so reloads and repeat sign-ins don't prompt again, and unsynced local edits (offline or while signed out) win on reconnect.
- **Friend codes:** randomly generated `SOLO-XXXX` (unambiguous alphabet), claimed atomically at `friendCodes/{code}`. Rules allow `get` by code but never listing the collection, and codes cannot be changed or deleted by clients.
- **Requests & friendships:** requests are `friendRequests/{from}_{to}`; the addressee accepts via a batch that creates `friendships/{from}_{to}` and deletes the request. Security rules verify the request exists and that the friendship id, requester, addressee, and members all match before allowing the create. Either member can delete the friendship to unfriend.
- **Public profile reads:** `users/{uid}` is readable by the owner, accepted friends, and the other side of a pending request, but the collection cannot be listed or enumerated.
- **No Cloud Functions / no Storage:** everything runs client-side on the free Spark plan; the rules enforce the integrity checks.

---

## Manual checklist (everything you need to do yourself)

All of these are done for `irqshake/solo-level` as of 2026-12-18:

- [x] Create a Firebase project (Spark plan) and register a **Web app**.
- [x] Enable **Google** under Authentication → Sign-in method.
- [x] Create a **Firestore Database** (Production mode) and **publish** `firestore.rules`.
- [x] Paste your web app config into `firebase-config.js`.
- [x] Push the folder to a public GitHub repository.
- [x] Enable **GitHub Pages** (branch `main`, folder `/ (root)`).
- [x] Add `irqshake.github.io` to Authentication → Settings → **Authorized domains**.
- [x] Open the live URL, sign in with Google, and confirm it shows **Synced**.
- [ ] Optionally test friends with a second Google account (see Part 5).
