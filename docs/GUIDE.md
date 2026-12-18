# SOLO LEVEL — full setup guide

[← Back to the README](../README.md)

A cloud-only personal leveling system — goals, daily tasks, focus sessions, streaks, ranks, and earned milestones — backed by **Google Sign-In** and **Firestore**, with **Friends**, a **global Leaderboard** (all-time and monthly, with permanent top-3 monthly titles), and a **hunter profile inspector** that shows each hunter's monthly titles, unlocked achievements, and monthly passes collected so far.

**Google sign-in is required.** Every change is saved directly to Firestore under your Google account. SOLO LEVEL does not store progress, settings, or account metadata in the browser, and it cannot be used offline — without a connection or a signed-in Google account you only see a sign-in / connection gate.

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

Google sign-in, cloud-only progress, friend codes, the global Leaderboard, and the hunter profile inspector were verified against this real project on both `http://localhost:8080` and <https://irqshake.github.io/solo-level/>. The Firebase parts of Part 1–4 below are already done; keep them as a reference or if you ever recreate the project.

> **Score integrity:** this is a Spark-only, serverless app. Firestore rules protect ownership and document shape, but the client writes XP, standings, and titles, so a determined user can forge their own scores. The Leaderboard is an honor system unless you add a trusted backend (Cloud Functions, Cloud Run, or another server) that validates progress.

---

## Files

| File | Purpose |
| --- | --- |
| `index.html` | The entire app (UI, styles, logic) plus the full-screen cloud sign-in / connection gate. |
| `cloud.js` | Firebase bridge (ES module): Google sign-in, Firestore reads/writes, gzip-compressed progress documents, realtime friend listeners, and the live all-time leaderboard query plus the standings-backed monthly leaderboard and monthly standings archive used for permanent titles. Loaded after the app. |
| `firebase-config.js` | Your Firebase web keys. Placeholder values leave the app on the "Cloud unavailable" gate. |
| `firestore.rules` | Security rules to paste into the Firebase console. |
| `README.md` | Quick start and overview. |
| `docs/GUIDE.md` | This full setup, testing, and troubleshooting guide. |

---

## What gets shared (privacy)

- **Private (your Google account only):** your full ledger — goals, tasks, focus sessions, settings, and app bookkeeping. Stored in Firestore at `progress/{uid}` as a gzip-compressed `Bytes` field (`statePack`) with a small `stateJson: 'gz'` sentinel, so it takes roughly 70–85% less space than raw JSON. Legacy `stateJson` documents are still read and are migrated to the compressed format on the next save. There is no failure journal and no image upload or attachment feature.
- **Public hunter profile — visible to accepted friends, any signed-in hunter on the global Leaderboard, and through the profile inspector:** display name, Google avatar, level, rank, total XP, XP earned in the current month (`monthKey` + `monthXp`), streak, this week's focus minutes, this week's completed tasks, goals completed, the names/icons of unlocked achievements (plus the earned/total count and rank title), the list of monthly passes collected so far (`month`, `passLevel`, `mastered`; pass names/icons are derived from the month when rendered) plus `passCount`, and your permanent monthly titles (`honors`: month + finishing place for any completed month where you finished top 3). The profile is fully overwritten on each publish (no merge) so stale fields never accumulate.
- **Monthly standings archive — readable by signed-in hunters, writable only by its owner:** while a month is active, each profile publish also writes your own compact entry to `monthlyStandings/{YYYY-MM}/entries/{uid}` with `uid`, `month`, `monthXp`, `xp`, `level`, `displayName`, `photoURL`, `rankCode`, `rankLabel`, `achTitle`, `streak`, `passCount`, `honorMonth`, `honorPlace`, and `updatedAt`. This single archive feeds both the **This month** leaderboard (top 100 by `monthXp`, no full-profile scans) and the permanent top-3 monthly titles after rollover, so titles can be awarded client-side without Cloud Functions. Entries are tiny scalar rows and historical months are kept as the title archive.
- **Never shared:** goals, tasks, session history, notes, settings. Your friend code is stored on your public profile document (needed for friend requests). The Leaderboard and profile inspector UI never display it, but signed-in clients can read the public profile document that contains it.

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
5. Firebase shows a `firebaseConfig` object. Keep this tab open — you'll copy these values in Part 2.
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

   Add your GitHub Pages domain here once you know it (Part 4), e.g. `yourname.github.io`. Use only the hostname — no `https://`, no slashes, no repository path.

### Create the Firestore database

1. In the left menu go to **Build → Firestore Database**.
2. Click **Create database**.
3. Choose **Production mode** (we'll paste rules that allow exactly what's needed).
4. Pick a location close to you (e.g. `asia-south1` for India, `nam5` for the US). This cannot be changed later, so pick sensibly. Click **Create**.
5. Once the database is ready, open the **Rules** tab.
6. Delete the default rules, paste the entire contents of `firestore.rules` from this folder, and click **Publish**.

> If you skip publishing the rules, sign-in works but progress, friends, and the Leaderboard fail with "permission-denied" errors.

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
- As long as the values start with `YOUR_`, the app treats cloud storage as "not configured" and stops on the **Cloud unavailable** gate. Fix `firebase-config.js` to continue.

---

## Part 3 — Try it locally

Google Sign-In, ES modules, and Firestore need a proper web origin (opening `index.html` from `file://` or without Firebase keys will stop on the gate), so serve the folder:

```powershell
# from the Solo-Levelling folder (any static server works)
npx serve .
# or
python -m http.server 8080
```

Then open <http://localhost:8080> (use `localhost`, not `127.0.0.1` — `localhost` is already in Firebase's authorized domains).

1. The full-screen gate asks you to **Continue with Google**. Nothing in the app is visible until sign-in finishes and your cloud progress has loaded.
2. First sign-in ever: a clean default ledger is created in Firestore and the onboarding screen appears.
3. Return sign-in: your progress loads from Firestore, so you pick up exactly where you left off. Any old browser-storage copy from an earlier version is ignored and removed on boot.
4. Onboarding and every later change save straight to Firestore; the sidebar status becomes **Synced** (about 0.6 s after your last change).
5. Open the **Friends** tab (in the sidebar, or the mobile bottom bar) to see your friend code like `SOLO-7K2Q`.
6. Open **Leaderboard** to switch between **All time** (ranked by total XP) and **This month** (ranked by XP earned in the current month), and click any row (or **Profile** on a friend card) to inspect their monthly titles, achievements, and monthly passes. The top 3 of each month keep a permanent title (see **Leaderboard and profile inspector** below).
7. At the top of Settings → **Account & sync** you can **Sync now**, **Copy friend code**, or **Sign out**. Under **Your data** you can **Delete Progress** or **Delete Account**.

---

## Part 4 — Put it on GitHub Pages (free hosting)

If you are starting from a fresh copy of this folder, initialize git from the folder:

```powershell
git init
git add index.html cloud.js firebase-config.js firestore.rules README.md
git commit -m "SOLO LEVEL cloud-only ledger"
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

## Part 5 — Test cloud storage and friends end to end

**Cloud-only storage across devices**

1. Sign in on your computer, log some focus or create a goal, wait for **Synced** (about 0.6 seconds after your last change).
2. Open the site on your phone (or another browser). You only see the gate until you sign in with the **same Google account**.
3. After sign-in, your ledger loads from Firestore exactly as you left it — there is no "two copies" prompt and no browser copy of progress.
4. Check the browser's DevTools → Application → Local Storage: no `sololevel.*` keys are created, and any keys left over from an older local-first version are deleted on boot.
5. Reload the page while signed in: it shows the gate briefly ("Connecting…"), loads your progress from Firestore, and reopens the app.

**Offline / save failure behavior**

1. Disconnect the network while signed in. A blocking **You're offline** gate covers the app and says a connection is needed to continue.
2. Reconnect. The app retries automatically; if the retry needs a manual nudge, click **Try again**. The gate closes and any in-memory changes made just before the disconnect are pushed to Firestore.
3. If a save is rejected (for example, Firestore rules are missing), a blocking **Couldn't save to the cloud** gate appears with the reason. Click **Try saving again** after fixing the cause, or **Sign out**.

**Sign-out and account switching**

1. Settings → **Sign out** asks for confirmation, clears the in-memory ledger, stops any running focus timer, and returns to the sign-in gate. Nothing is left in browser storage.
2. Signing in with a different Google account loads that account's own Firestore progress (or starts fresh with onboarding). The previous account's data never appears.
3. Settings → **Your data → Delete Progress** (type `RESET`) deletes `progress/{uid}`, resets your goals, tasks, sessions, stats, achievements, and settings to a clean slate, resets your public stats, reopens onboarding, and keeps you signed in with your friend code, friends, and permanent monthly titles intact.
4. Settings → **Your data → Delete Account** (type `DELETE`) permanently deletes your Firebase Auth sign-in account and every database record tied to it: `progress/{uid}`, `users/{uid}`, `friendCodes/{code}`, your own entries in `monthlyStandings/{month}/entries/{uid}` for every tracked month, and all of your `friendRequests` and `friendships`. It then signs you out. A recent Google sign-in may be requested. This cannot be undone.

**Friends**

1. Sign in as your first Google account (Account A) → Friends tab → copy your friend code or invite link.
2. Sign in as Account B (use a second Google account — e.g. an incognito window or a different browser profile). You can open Account A's invite link, which prefills the code, or paste the code under **Add a friend** → **Send request**.
3. Account A sees a badge on **Friends**; open it and click **Accept**.
4. Both accounts now see each other's level, rank, XP, streak, weekly focus, and goals completed. Either can click **Profile** to inspect the other's achievements and monthly passes. Use **Remove** to unfriend.
5. **Decline** removes an incoming request; **Cancel** withdraws an outgoing one.

**Leaderboard and profile inspector**

1. Sign in with Google (any account) and open **Leaderboard** in the sidebar (or **Ranks** in the mobile bottom bar). You should see two tabs — **All time** and **This month**:
   - **All time** lists every linked hunter ranked by total XP (limit 100). Your own row is highlighted and marked **You**; if you are outside the top 100, your standing is pinned below the list.
   - **This month** lists only hunters who have a standing in the current month, ranked by XP earned this month (`monthXp`). It reads only the top 100 compact entries from `monthlyStandings/{YYYY-MM}/entries` ordered by `monthXp` descending, excludes stale totals from earlier months, and names the current month in the toolbar.
2. **Permanent monthly titles (top 3 every month):** when a month closes, each hunter's final standing is read from `monthlyStandings/{YYYY-MM}/entries` (ordered by `monthXp` descending). Hunters who finished **#1, #2, or #3** self-award a permanent title the next time they sign in, return on a new day, or roll over the month: **`<Month> <Year> Champion`**, **`<Month> <Year> Silver`**, or **`<Month> <Year> Bronze`** (for example *November 2026 Champion*). The title is saved in your private ledger (`meta.monthlyHonors`), published on your public profile (`honors`), and kept permanently — it survives later months and **Delete Progress**, and is only removed with **Delete Account**. It appears beside your hunter title in the dashboard hero, as a chip on your Leaderboard and Friends cards, and in a **Monthly titles** hall inside the profile inspector. The **This month** tab shows a note explaining how to earn one; current-month standing updates live, and the title is awarded once the month has ended.
3. Click a row on either tab to open the hunter profile: public stats, the **Monthly titles** hall (permanent top-3 honors with month and finishing place), the **Trophy hall** (rank title, earned/total count, and unlocked achievements), and **Monthly passes** collected so far with their levels and mastered badges. Rows on **This month** carry a compact summary; clicking one loads the full public profile document on demand, falling back to the summary if the profile can't be read.
4. Earn an achievement, finish a focus session, claim XP, or claim this month's pass — your monthly XP and total XP update live for other signed-in hunters as soon as your profile republishes (about 0.6 seconds after the change).
5. Sign out: the app closes behind the sign-in gate and every realtime listener (progress, friends, both leaderboards) is released.

> Both leaderboards and permanent monthly titles require the latest `firestore.rules` (signed-in read/list on `users/{uid}` with owner-only validated writes, now including `monthKey`, `monthXp`, `passCount`, and `honors`; signed-in read on `monthlyStandings/{month}/entries` with owner-only validated writes/deletes, now including the compact summary fields `photoURL`, `rankCode`, `rankLabel`, `achTitle`, `streak`, `passCount`, `honorMonth`, and `honorPlace`). If you published the earlier rules, paste and publish `firestore.rules` again.

**Legacy failure journal removed**

- The failure journal (records, triggers, lessons, and attached evidence images) has been removed completely. New saves never include a `failures` field. If an older `progress/{uid}` document still contains one, it is stripped in memory on load and the cleaned ledger is written back to Firestore automatically.

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| Gate says **Cloud unavailable** ("Firebase is not configured") | `firebase-config.js` still has `YOUR_...` placeholders, or the file isn't loading. Paste your web app config and reload. |
| Gate says **Cloud unavailable** ("The cloud service could not start") | The Firebase SDK from `gstatic.com` could not be loaded. Check your connection, allow the CDN, and reload. |
| Gate says **Could not load your progress** | Firebase could not be reached or rules rejected the read. Check your connection and that the latest `firestore.rules` are published, then click **Try again**. |
| "Google sign-in is not enabled yet" (`operation-not-allowed`) | Enable the Google provider under Authentication → Sign-in method. |
| "This domain is not authorized" (`unauthorized-domain`) | Add `localhost` (for local) or `<username>.github.io` (for live) under Authentication → Settings → Authorized domains. |
| "Firebase refused the action" (`permission-denied`) | Make sure you pasted and **published** `firestore.rules` on the Firestore **Rules** tab, and that you created the Firestore database (not Realtime Database). |
| "The Firebase config looks wrong" | Re-copy the config object into `firebase-config.js` — check `apiKey`, `projectId`, `appId`, `authDomain`. |
| Sign-in popup blocked | Allow popups for the site, or open the site directly in a new tab (not inside a restricted in-app browser). |
| Changed `firestore.rules` but progress/friends still fail | Click **Publish** in the Rules tab; rules take a few seconds to deploy. |
| Leaderboard says "Could not load the ranks" (`permission-denied`) | Republish the latest `firestore.rules` — the Leaderboard needs `allow get`/`allow list` on `users/{uid}` for signed-in users, and the profile shape validation must match what the app writes. |
| **Delete Account** fails with `permission-denied` | Republish the latest `firestore.rules` — account deletion needs owner delete on `friendCodes/{code}` and `monthlyStandings/{month}/entries/{uid}` as well as `progress/{uid}`, `users/{uid}`, friend requests, and friendships. The batch is atomic, so nothing is deleted until every rule allows it. |
| Monthly titles never appear after a month ends | Republish the latest `firestore.rules` (it adds `honors` on `users/{uid}` and read/write rules for `monthlyStandings/{month}/entries`), then sign in again or open the app on a new day so the closed-month check runs. Your standing is archived while the month is active whenever your profile publishes with `monthXp > 0`. |
| **Delete Account** says sign-in was cancelled | The Google confirmation popup was closed or blocked. Nothing was deleted — allow popups and try again. |
| A hunter's profile shows "No trophies unlocked yet" or "No monthly passes collected yet" | Expected for profiles saved by an older version (or before they earn anything); their next save/publish fills in achievements and passes automatically. |
| **This month** leaderboard is empty or shows "No monthly XP yet" | Republish the latest `firestore.rules` so `users/{uid}` accepts `monthKey`/`monthXp`/`passCount` and `monthlyStandings/{month}/entries` accepts the compact standings fields, then reload and earn or save progress so your profile publishes. The monthly board reads `monthlyStandings/{month}/entries`; hunters saved by an older version join after their next publish (they still appear under **All time**). |
| Gate says **Couldn't save to the cloud** ("larger than the cloud document limit") | Firestore's document limit is 1 MiB. In modern browsers your ledger JSON is gzip-compressed before saving, so raw progress can be up to about 2.5 MB — typically several times more entries than the old raw-JSON limit; if even compressed data exceeds about 900 KB, or the browser lacks `CompressionStream` and raw JSON exceeds about 900 KB, the gate blocks until you trim long entries. |
| Gate says **"Your saved cloud progress could not be read"** | The compressed `statePack` bytes in `progress/{uid}` could not be decoded (corrupt or truncated write). Your progress is not overwritten; try reloading, or inspect the document in the Firebase console. |
| Gate says **You're offline** | SOLO LEVEL has no offline copy. Reconnect and click **Try again** (or wait for the automatic retry). |

### Quick sanity checks

- Open the browser console on the page. On load you should see no errors when everything is configured.
- In Firebase Console → Firestore Database → Data, after first sign-in you should see:
  - `progress/{your-uid}` with `statePack` (compressed `Bytes`), `stateJson: 'gz'`, `updatedAt`, `deviceId`, `appVersion` — older docs may instead hold plain `stateJson` text until their next save
  - `users/{your-uid}` with your public profile: stats, `friendCode`, `monthKey`/`monthXp` (current-month XP), `achievements` (earned/total/title/items), `passes` (compact monthly pass summaries: `month`, `passLevel`, `mastered`), `passCount`, and `honors` (permanent top-3 monthly titles as `{ month, place }`)
  - `monthlyStandings/{YYYY-MM}/entries/{your-uid}` with your compact archived standing for each month you earned XP (`uid`, `month`, `monthXp`, `xp`, `level`, `displayName`, `photoURL`, `rankCode`, `rankLabel`, `achTitle`, `streak`, `passCount`, `honorMonth`, `honorPlace`, `updatedAt`)
  - `friendCodes/SOLO-XXXX` → `{ uid }`
  - `friendRequests/...` while a request is pending
  - `friendships/...` once accepted
- In DevTools → Application → Local Storage for the site, there should be **no** `sololevel.*` keys after boot.

---

## How it works (for the curious)

- **Cloud-only boot & gate:** the app renders behind a full-screen `#cloudGate` (`loading`, `signed-out`, `unconfigured`, `offline`, `save-error`, `error`). The app shell stays locked until Firebase auth resolves to a signed-in user and their `progress/{uid}` document has been loaded (or a fresh default ledger has been written).
- **State storage (compressed):** the whole app state is serialised as JSON and gzip-compressed in the browser (`CompressionStream('gzip')`) into a Firestore `Bytes` field `progress/{uid}.statePack`, with `updatedAt`, `deviceId`, and `appVersion` alongside it. A tiny `stateJson: 'gz'` sentinel is kept so an older cached app tab that only understands `stateJson` fails safely instead of treating the document as empty and overwriting it. If compression is unavailable or fails, the bridge falls back to plain `stateJson` text. Legacy `stateJson` documents still load and are migrated to `statePack` on the next save; corrupt compressed payloads surface a readable error and are never overwritten. `statePack` + metadata must stay under the 900 KB document budget (leaving margin under Firestore's 1 MiB limit), which allows up to about 2.5 MB of raw ledger JSON because of compression (typically several times more entries than the old 850 KB raw-JSON limit). Legacy `failures` keys from older documents are stripped on load; no failure journal or images are stored. On load, old settled forecasts are dropped and only the last 30 days of `dailyBonuses`/`dailyChecklist` are kept to shrink the ledger.
- **No browser persistence:** `loadState()` always returns a clean default in memory; `saveState()` never touches `localStorage`. Legacy keys (`sololevel.system.v2`, `sololevel.cloud.*`, `sololevel.pendingInvite.v1`) are deleted on boot. `deviceId`, the current account, and invite codes are in-memory only for the tab. A `?add=SOLO-XXXX` invite stays in the URL until the signed-in session consumes it.
- **Sync policy:** last-write-wins whole-state sync. Writes are debounced ~600 ms after each change. Each tab has a random in-memory `deviceId`; snapshots from your own device just update the "Synced" status, while snapshots from another device replace the in-memory state and re-render. If the browser goes offline or a write fails, the blocking gate appears and **Try again** replays the in-memory state to Firestore.
- **Sign-out / account switch:** auth loss tears down every realtime listener, stops and resets the focus timer, closes open modals, wipes the in-memory state, and returns to the sign-in gate.
- **Friend codes:** randomly generated `SOLO-XXXX` (unambiguous alphabet), claimed atomically at `friendCodes/{code}`. Rules allow `get` by code but never listing the collection; codes cannot be changed by clients, and only the owner can delete their own code as part of account deletion.
- **Requests & friendships:** requests are `friendRequests/{from}_{to}`; the addressee accepts via a batch that creates `friendships/{from}_{to}` and deletes the request. Security rules verify that the canonical request exists and that the friendship id, requester, addressee, and members match before allowing the create. Either member can delete the friendship to unfriend.
- **Public profile & leaderboard:** `users/{uid}` is the single public profile doc, fully overwritten on each publish (no merge, so no stale keys linger) with a minimal compact shape. Any signed-in hunter can `get` and `list` these docs. The **All time** board runs `collection('users')` ordered by `xp` descending with limit 100; the **This month** board runs a single-field `orderBy('monthXp','desc')` + `limit(100)` query on the current month's `monthlyStandings/{YYYY-MM}/entries` docs — no composite index needed on Spark, and no full-profile scans — and maps each compact row to a summary entry (full profile loaded only when inspecting a hunter). Only the owner can create/update/delete, `friendCode` is immutable after creation, and the rules whitelist exactly the public keys with type/size bounds. Monthly passes are stored compactly as `{ month, passLevel, mastered }` plus `passCount` (labels/icons are derived from the month on render; older docs with stored labels/icons still normalize). Monthly XP is tracked independently of whether the monthly pass was claimed (legacy monthly pass XP is seeded into it on load); private data never enters this document.
- **Permanent monthly titles (no Cloud Functions):** each profile publish with `monthXp > 0` also writes the owner's own compact entry in `monthlyStandings/{YYYY-MM}/entries/{uid}` (rules require `uid == auth.uid`, a valid `{YYYY-MM}` path month, matching `month` field, and bounded scalar fields; summary mirrors `photoURL`, `rankCode`, `rankLabel`, `achTitle`, `streak`, `passCount`, and the primary monthly honor as `honorMonth`/`honorPlace`). After a month ends, signed-in clients check the hunter's eligible closed months (last 6 pending per pass) via `listMonthlyTop(month, 10)` — a single-field `orderBy('monthXp','desc')` + `limit(10)` query, so no composite index is needed. If the hunter ranks in the top 3, the client derives the fixed title text from the month and place (never from stored strings), writes `meta.monthlyHonors[month] = { month, place, monthXp, awardedAt }`, shows a celebration toast, and republishes the public profile's `honors` list (`{ month, place }`; normalized, deduped per month, capped at 120). Titles are keyed by month, so each month's top 3 get their own title that stacks in the hero badge title/aria label, Leaderboard/Friends chip (primary = highest place, then most recent), and profile inspector **Monthly titles** hall. Historical standings are never pruned; they are the compact title archive.
- **Profile inspector:** the Leaderboard and Friends views reuse one modal; **All time** rows render from the full leaderboard snapshot, while **This month** rows carry a compact summary (`__summary`) and fetch `users/{uid}` on click so the inspector still shows the full trophy hall, passes, and monthly titles (falling back to the summary if the profile read fails). Friend and direct opens use the watched/cached full profile or a direct `getUserProfile` read. All remote strings are HTML-escaped, avatars/icons are whitelisted, and older docs missing `achievements`/`passes`/`honors` (or newer fields like `passCount`) get friendly defaults.
- **One active objective at a time:** `state.goals` supports `active`, `paused`, and `completed`. The app never lets more than one objective be active. Clicking **New goal** (or submitting an objective form) while one is active is blocked with a clear message; **Mark complete** closes the active objective so a new one can be created. Reopening a completed objective or choosing **Make active** on a paused objective asks for confirmation and pauses the previously active objective, keeping all progress and history. Auto-completion closes an objective when its target is reached, and auto-reopen only fires when no other objective is active. Legacy ledgers that stored several active objectives keep the newest one active and mark the rest as paused on load. The Goals panel shows Active, Paused, Completed, and All filters, and only the active objective can receive new linked tasks/focus.
- **Delete Progress vs Delete Account:** Delete Progress removes and rewrites your private ledger as a clean default (goals, tasks, sessions, settings, stats) and refreshes your public stats, while keeping your sign-in, friend code, friendships, and permanent `monthlyHonors` (carried into the reset ledger and republished). Delete Account confirms recent Google sign-in, then atomically deletes `progress/{uid}`, `users/{uid}`, `friendCodes/{code}`, your own `monthlyStandings/{month}/entries/{uid}` docs for up to 120 tracked months, and all linked `friendRequests` and `friendships` in one Firestore batch before deleting the Firebase Auth user. After the Auth user is removed, the app signs out to the gate.
- **No Cloud Functions / no Storage:** everything runs client-side on the free Spark plan. Firestore rules enforce ownership and document shape, but XP, standings, and monthly titles are self-reported by the signed-in client. On Spark there is no trusted server to independently prove that scores were earned; treat the leaderboard as an honor system unless you add a backend.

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
- [x] Publish the updated `firestore.rules` that make `users/{uid}` listable for the global Leaderboard and allow achievements/monthly passes on the public profile.
- [x] Ship the cloud-only build: sign-in gate, no browser progress storage, no Import/Export/Local-first labels, legacy keys purged on boot.
- [x] Publish the latest `firestore.rules` (adds owner delete on `friendCodes/{code}` and `monthlyStandings/{month}/entries/{uid}` for **Delete Account**; `monthKey`/`monthXp`/`passCount`/`honors` on `users/{uid}`; compact standings fields `photoURL`, `rankCode`, `rankLabel`, `achTitle`, `streak`, `passCount`, `honorMonth`, `honorPlace` on `monthlyStandings/{month}/entries/{uid}`; and read/write rules for the `monthlyStandings` archive that now backs both the **This month** leaderboard and permanent top-3 monthly titles). Verified live: profile publish and standings create/read/delete succeed. Compressed `progress/{uid}` saves need no rules change (`progress` remains owner-only).
- [ ] Optionally test friends and the Leaderboard with a second Google account (see Part 5).
