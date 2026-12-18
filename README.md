<div align="center">
  <a href="https://irqshake.github.io/solo-level/">
    <img src="assets/banner.svg" alt="SOLO LEVEL — turn your real life into a solo leveling system" width="100%" />
  </a>
</div>

<div align="center">

[![Open the live app](https://img.shields.io/badge/OPEN_THE_APP-irqshake.github.io%2Fsolo--level-6366F1?style=for-the-badge&logo=googlechrome&logoColor=white)](https://irqshake.github.io/solo-level/)
[![Firebase](https://img.shields.io/badge/FIREBASE-AUTH_%2B_FIRESTORE-18181B?style=for-the-badge&logo=firebase&logoColor=FFCA28)](https://firebase.google.com/)
[![Cloud only](https://img.shields.io/badge/STORAGE-CLOUD_ONLY-18181B?style=for-the-badge&logo=icloud&logoColor=A78BFA)](#privacy)
[![License](https://img.shields.io/badge/LICENSE-GPL--3.0-18181B?style=for-the-badge&logo=gnu&logoColor=white)](LICENSE)

### Level up in real life.

**Goals · Focus · Streaks · Ranks · Monthly titles**

A private progress ledger and a public hunter profile, synced with Google Sign-In and Firestore.

<sub>Google sign-in required · No local progress · Runs on the free Spark plan</sub>

</div>

---

## ✦ What you get

| System | What it does |
| :--- | :--- |
| **01 · Objectives** | Turn what matters into one active objective, then break it into daily quests. Pause, complete, and reopen objectives without losing history. |
| **02 · Focus sessions** | Run a focus timer, log deep work, and earn XP for the time you actually put in. |
| **03 · Streaks & ranks** | Build momentum, climb hunter ranks, unlock achievements, and collect monthly pass rewards. |
| **04 · Leaderboard** | Compare hunters on the **All time** and **This month** boards. Your own row is always easy to find. |
| **05 · Permanent titles** | Finish top 3 in any month to earn a permanent **Champion**, **Silver**, or **Bronze** title. It survives every later month and Delete Progress. |
| **06 · Friends & profiles** | Share a friend code, send requests, and inspect hunter profiles with trophies, passes, and a monthly title hall. |

## ✦ Quick start

### Use the live app

**[Open SOLO LEVEL →](https://irqshake.github.io/solo-level/)**

Sign in with Google, finish onboarding, and create your first objective.

### Run it locally

Firebase is already wired up in `firebase-config.js`, and the security rules live in `firestore.rules`.

```powershell
# from this folder — any static server works
npx serve .

# then open http://localhost:8080
```

> Use `localhost`, not `127.0.0.1`. It is already in Firebase's authorized domains.

## ✦ Under the hood

| Layer | Choice |
| :--- | :--- |
| **Frontend** | One self-contained `index.html` — UI, styles, state, and game logic |
| **Sign-in** | Firebase Authentication with Google |
| **Database** | Cloud Firestore, Spark plan |
| **Progress** | Gzip-compressed Firestore `Bytes` at `progress/{uid}` |
| **Leaderboard** | Compact monthly standings, top 100, no composite indexes |
| **Hosting** | GitHub Pages |
| **Titles** | Top 3 of each month, kept permanently |

## ✦ Privacy

- **Private:** goals, tasks, focus sessions, notes, and settings — stored only in `progress/{uid}` for the signed-in owner.
- **Public:** hunter name, avatar, level, rank, XP, streak, achievements, monthly passes, and permanent titles — stored in `users/{uid}`.
- **No browser progress:** `localStorage` is never used for your ledger. Legacy local keys are removed on boot.
- **No offline copy:** a connection and a Google account are required. If the cloud is unreachable, the app waits at the gate.

## ✦ Project files

| File | Purpose |
| :--- | :--- |
| `index.html` | The entire app: UI, styles, game logic, and the cloud gate |
| `cloud.js` | Firebase bridge: auth, Firestore, compressed progress, friends, leaderboards |
| `firebase-config.js` | Public Firebase web config |
| `firestore.rules` | Firestore security rules |
| `assets/banner.svg` | The README banner |
| `docs/GUIDE.md` | Full setup, testing, and troubleshooting guide |

## ✦ If something goes wrong

| Symptom | Fix |
| :--- | :--- |
| **Couldn't save to the cloud** | Check your connection, confirm the latest `firestore.rules` are published, and keep compressed progress under the 900 KB document budget. |
| **permission-denied** | Publish the current `firestore.rules` in the Firebase console. |
| **unauthorized-domain** | Add the hostname (for example `irqshake.github.io`) under Authentication → Settings → Authorized domains. |
| **You're offline** | Reconnect and click **Try again**. SOLO LEVEL has no offline mode. |

Need the full setup walkthrough, database layout, test checklist, or deeper troubleshooting? **[Read the full guide →](docs/GUIDE.md)**

---

<div align="center">
  <sub>Built with Google Sign-In + Firestore · Hosted on GitHub Pages · GPL-3.0</sub>
</div>
