/* ==========================================================================
   SOLO LEVEL — Firebase bridge (Google sign-in, Firestore progress, friends)
   Loaded as an ES module from index.html after the main app script.
   Exposes window.SoloCloud and hands it to window.SoloCloudBridge.attach().
   Progress lives only in Firestore; if firebase-config.js still has
   placeholder values, the app stays on the "Cloud unavailable" gate.
   ========================================================================== */
const cfg = (window.FIREBASE_CONFIG || {});
const isPlaceholder = (value) => !value || /^YOUR_/i.test(String(value).trim());
const api = {
  available: false,
  reason: ''
};

if (isPlaceholder(cfg.apiKey) || isPlaceholder(cfg.projectId) || isPlaceholder(cfg.appId)) {
  api.reason = 'not-configured';
  announce();
} else {
  await bootFirebase();
}

function announce() {
  window.SoloCloud = api;
  try {
    if (window.SoloCloudBridge && typeof window.SoloCloudBridge.attach === 'function') {
      window.SoloCloudBridge.attach(api);
    }
  } catch (err) {
    console.error('SOLO LEVEL: cloud bridge attach failed', err);
  }
  window.dispatchEvent(new CustomEvent('solocloud:ready', { detail: api }));
}

async function bootFirebase() {
  try {
    /* Pinned Firebase JS SDK (modular) from the official CDN. */
    const VERSION = '11.6.0';
    const base = `https://www.gstatic.com/firebasejs/${VERSION}`;
    const [appSdk, authSdk, dbSdk] = await Promise.all([
      import(`${base}/firebase-app.js`),
      import(`${base}/firebase-auth.js`),
      import(`${base}/firebase-firestore.js`)
    ]);

    const app = appSdk.initializeApp(cfg);
    const auth = authSdk.getAuth(app);
    const db = dbSdk.getFirestore(app);
    const googleProvider = new authSdk.GoogleAuthProvider();
    googleProvider.setCustomParameters({ prompt: 'select_account' });

    const docPath = (name) => dbSdk.doc(db, name);
    const requestId = (from, to) => `${from}_${to}`;
    const friendshipId = (from, to) => `${from}_${to}`;

    Object.assign(api, {
      available: true,
      version: VERSION,

      onAuth(callback) {
        return authSdk.onAuthStateChanged(auth, (user) => {
          callback(user ? {
            uid: user.uid,
            displayName: user.displayName || '',
            email: user.email || '',
            photoURL: user.photoURL || ''
          } : null);
        });
      },

      async signIn() {
        try {
          const result = await authSdk.signInWithPopup(auth, googleProvider);
          return result && result.user ? result.user.uid : null;
        } catch (err) {
          const code = err && err.code;
          if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
            await authSdk.signInWithRedirect(auth, googleProvider);
            return null;
          }
          throw err;
        }
      },

      signOut() {
        return authSdk.signOut(auth);
      },

      /* ----- private progress document ----- */
      async getProgress(uid) {
        const snap = await dbSdk.getDoc(docPath(`progress/${uid}`));
        return snap.exists() ? snap.data() : null;
      },
      async saveProgress(uid, payload) {
        await dbSdk.setDoc(docPath(`progress/${uid}`), payload);
      },
      async deleteProgress(uid) {
        await dbSdk.deleteDoc(docPath(`progress/${uid}`));
      },
      /* Permanently delete the signed-in account and every database record tied to it. */
      async deleteAccount({ uid, friendCode, months } = {}) {
        const user = auth.currentUser;
        if (!user || (uid && user.uid !== uid)) {
          throw Object.assign(new Error('You are not signed in.'), { code: 'auth/not-signed-in' });
        }
        const ownerUid = user.uid;
        const reauthenticate = async () => {
          const provider = new authSdk.GoogleAuthProvider();
          if (user.email) provider.setCustomParameters({ login_hint: user.email });
          const cred = await authSdk.reauthenticateWithPopup(user, provider);
          if (!cred || !cred.user || cred.user.uid !== ownerUid) {
            throw Object.assign(new Error('Use the same Google account to confirm deletion.'), { code: 'auth/user-mismatch' });
          }
        };
        /* Firebase requires a recent sign-in before deleting an auth account. */
        let needsReauth = true;
        try {
          const token = await user.getIdTokenResult();
          const authTime = Number(token && token.claims && token.claims.auth_time) * 1000;
          if (authTime && Date.now() - authTime < 4 * 60 * 1000) needsReauth = false;
        } catch { /* ask to confirm below */ }
        if (needsReauth) await reauthenticate();
        /* Collect everything linked to this account, then remove it in one atomic batch. */
        const [sentReq, recvReq, links] = await Promise.all([
          dbSdk.getDocs(dbSdk.query(dbSdk.collection(db, 'friendRequests'), dbSdk.where('from', '==', ownerUid))),
          dbSdk.getDocs(dbSdk.query(dbSdk.collection(db, 'friendRequests'), dbSdk.where('to', '==', ownerUid))),
          dbSdk.getDocs(dbSdk.query(dbSdk.collection(db, 'friendships'), dbSdk.where('members', 'array-contains', ownerUid)))
        ]);
        const batch = dbSdk.writeBatch(db);
        batch.delete(docPath(`progress/${ownerUid}`));
        batch.delete(docPath(`users/${ownerUid}`));
        const code = String(friendCode || '').trim();
        if (/^SOLO-[A-Z0-9]{4}$/.test(code)) batch.delete(docPath(`friendCodes/${code}`));
        const standingMonths = Array.from(new Set((Array.isArray(months) ? months : [])
          .map((month) => String(month || ''))
          .filter((month) => /^\d{4}-\d{2}$/.test(month)))).slice(0, 120);
        standingMonths.forEach((month) => batch.delete(docPath(`monthlyStandings/${month}/entries/${ownerUid}`)));
        const seen = new Set();
        sentReq.docs.concat(recvReq.docs, links.docs).forEach((entry) => {
          if (!entry || seen.has(entry.ref.path)) return;
          seen.add(entry.ref.path);
          batch.delete(entry.ref);
        });
        await batch.commit();
        try {
          await authSdk.deleteUser(user);
        } catch (err) {
          if (err && err.code === 'auth/requires-recent-login') {
            await reauthenticate();
            await authSdk.deleteUser(user);
          } else {
            throw err;
          }
        }
        return true;
      },
      watchProgress(uid, onData, onError) {
        return dbSdk.onSnapshot(
          docPath(`progress/${uid}`),
          (snap) => onData(snap.exists() ? snap.data() : null),
          (err) => { if (typeof onError === 'function') onError(err); }
        );
      },

      /* ----- public stats profile ----- */
      async getUserProfile(uid) {
        const snap = await dbSdk.getDoc(docPath(`users/${uid}`));
        return snap.exists() ? snap.data() : null;
      },
      async saveUserProfile(uid, profile) {
        await dbSdk.setDoc(docPath(`users/${uid}`), profile, { merge: true });
      },
      watchUserProfile(uid, onData) {
        return dbSdk.onSnapshot(
          docPath(`users/${uid}`),
          (snap) => onData(snap.exists() ? snap.data() : null),
          () => { /* permission revoked (e.g. request declined or unfriended) — ignore */ }
        );
      },

      /* ----- global leaderboard (public profile docs, ranked by XP) ----- */
      async listLeaderboard(limitCount = 100) {
        const q = dbSdk.query(
          dbSdk.collection(db, 'users'),
          dbSdk.orderBy('xp', 'desc'),
          dbSdk.limit(Math.max(1, Math.min(100, Number(limitCount) || 100)))
        );
        const snap = await dbSdk.getDocs(q);
        return snap.docs.map((entry) => Object.assign({ uid: entry.id }, entry.data()));
      },
      watchLeaderboard(limitCount, onData, onError) {
        const q = dbSdk.query(
          dbSdk.collection(db, 'users'),
          dbSdk.orderBy('xp', 'desc'),
          dbSdk.limit(Math.max(1, Math.min(100, Number(limitCount) || 100)))
        );
        return dbSdk.onSnapshot(
          q,
          (snap) => onData(snap.docs.map((entry) => Object.assign({ uid: entry.id }, entry.data()))),
          (err) => { if (typeof onError === 'function') onError(err); }
        );
      },
      /* Monthly board: equality-only query on monthKey (automatic single-field index),
         then the app filters to the current month and sorts by monthXp. */
      async listMonthlyLeaderboard(month, limitCount = 500) {
        const safeMonth = /^\d{4}-\d{2}$/.test(String(month || '')) ? String(month) : '';
        if (!safeMonth) return [];
        const q = dbSdk.query(
          dbSdk.collection(db, 'users'),
          dbSdk.where('monthKey', '==', safeMonth),
          dbSdk.limit(Math.max(1, Math.min(500, Number(limitCount) || 500)))
        );
        const snap = await dbSdk.getDocs(q);
        return snap.docs.map((entry) => Object.assign({ uid: entry.id }, entry.data()));
      },
      watchMonthlyLeaderboard(month, limitCount, onData, onError) {
        const safeMonth = /^\d{4}-\d{2}$/.test(String(month || '')) ? String(month) : '';
        if (!safeMonth) {
          onData([]);
          return () => {};
        }
        const q = dbSdk.query(
          dbSdk.collection(db, 'users'),
          dbSdk.where('monthKey', '==', safeMonth),
          dbSdk.limit(Math.max(1, Math.min(500, Number(limitCount) || 500)))
        );
        return dbSdk.onSnapshot(
          q,
          (snap) => onData(snap.docs.map((entry) => Object.assign({ uid: entry.id }, entry.data()))),
          (err) => { if (typeof onError === 'function') onError(err); }
        );
      },
      /* Monthly standings archive: each user writes only their own entry while
         the month is active. After the month closes, clients read the top
         entries here to award permanent titles (no Cloud Functions needed). */
      async saveMonthlyStanding(uid, month, standing = {}) {
        const safeMonth = /^\d{4}-\d{2}$/.test(String(month || '')) ? String(month) : '';
        const user = auth.currentUser;
        if (!safeMonth) return false;
        if (!user || user.uid !== uid) {
          throw Object.assign(new Error('You are not signed in.'), { code: 'auth/not-signed-in' });
        }
        await dbSdk.setDoc(docPath(`monthlyStandings/${safeMonth}/entries/${uid}`), {
          uid,
          month: safeMonth,
          monthXp: Math.max(0, Math.round(Number(standing.monthXp) || 0)),
          xp: Math.max(0, Math.round(Number(standing.xp) || 0)),
          level: Math.max(1, Math.round(Number(standing.level) || 1)),
          displayName: String(standing.displayName || 'Hunter').slice(0, 40),
          updatedAt: Date.now()
        });
        return true;
      },
      async listMonthlyTop(month, limitCount = 10) {
        const safeMonth = /^\d{4}-\d{2}$/.test(String(month || '')) ? String(month) : '';
        if (!safeMonth) return [];
        const q = dbSdk.query(
          dbSdk.collection(db, 'monthlyStandings', safeMonth, 'entries'),
          dbSdk.orderBy('monthXp', 'desc'),
          dbSdk.limit(Math.max(1, Math.min(20, Number(limitCount) || 10)))
        );
        const snap = await dbSdk.getDocs(q);
        return snap.docs.map((entry) => Object.assign({ uid: entry.id }, entry.data()));
      },

      /* ----- friend codes ----- */
      async lookupFriendCode(code) {
        const snap = await dbSdk.getDoc(docPath(`friendCodes/${code}`));
        return snap.exists() ? (snap.data().uid || null) : null;
      },
      async claimFriendCode(uid, code) {
        /* Rules only allow create, so a collision throws and the caller retries with a new code. */
        await dbSdk.setDoc(docPath(`friendCodes/${code}`), { uid });
      },

      /* ----- friend requests ----- */
      async sendFriendRequest(from, to) {
        await dbSdk.setDoc(docPath(`friendRequests/${requestId(from, to)}`), {
          from, to, createdAt: Date.now()
        });
      },
      async deleteFriendRequest(from, to) {
        await dbSdk.deleteDoc(docPath(`friendRequests/${requestId(from, to)}`));
      },
      async acceptFriendRequest(from, me) {
        const batch = dbSdk.writeBatch(db);
        batch.set(docPath(`friendships/${friendshipId(from, me)}`), {
          requester: from,
          addressee: me,
          members: [from, me],
          createdAt: Date.now()
        });
        batch.delete(docPath(`friendRequests/${requestId(from, me)}`));
        await batch.commit();
      },
      watchFriendRequests(uid, kind, onData) {
        const field = kind === 'incoming' ? 'to' : 'from';
        const q = dbSdk.query(dbSdk.collection(db, 'friendRequests'), dbSdk.where(field, '==', uid));
        return dbSdk.onSnapshot(
          q,
          (snap) => onData(snap.docs.map((entry) => Object.assign({ id: entry.id }, entry.data()))),
          () => { /* ignore transient listener errors */ }
        );
      },

      /* ----- friendships ----- */
      watchFriendships(uid, onData) {
        const q = dbSdk.query(dbSdk.collection(db, 'friendships'), dbSdk.where('members', 'array-contains', uid));
        return dbSdk.onSnapshot(
          q,
          (snap) => onData(snap.docs.map((entry) => Object.assign({ id: entry.id }, entry.data()))),
          () => { /* ignore transient listener errors */ }
        );
      },
      async removeFriendship(id) {
        await dbSdk.deleteDoc(docPath(`friendships/${id}`));
      }
    });

    announce();
  } catch (err) {
    api.available = false;
    api.reason = 'load-failed';
    api.error = String((err && err.message) || err);
    console.error('SOLO LEVEL: Firebase failed to initialise', err);
    announce();
  }
}
