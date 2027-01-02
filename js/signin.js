// Signing in with email or Google, on the game's own website. On Claude no page may talk to Firebase, and Claude signs people in itself (riders.js).
import { store, riders, settled } from './riders.js';
const FIREBASE = { apiKey: 'AIzaSyDFZF2pWu6k3MMW1W12IYPfTysbc9COR5A', authDomain: 'dropline-68e6b.firebaseapp.com', projectId: 'dropline-68e6b', appId: '1:667617097211:web:18b91227c494cd9df6875e' }; // the website's own project. Not a secret: what somebody may see or change is decided by firestore.rules
const LIVE = 'https://dropline-68e6b-default-rtdb.europe-west1.firebasedatabase.app'; // the second database, for rooms (js/room.js): it tells everybody in a moment, which the first one is too slow and too dear for. Its rules: database.rules.json
const SITES = ['detevasi-cyber.github.io', 'localhost']; // Firebase has the same list, as its authorised domains
const WRONG = 'Email or password is wrong. No account yet? Press Create account.', WHY = {
  'invalid-credential': WRONG, 'user-not-found': WRONG, 'wrong-password': WRONG, 'email-already-in-use': 'This email already has an account. Press Sign in, or use the Google button if you made it with Google.', 'invalid-email': 'Type in your email address.', 'missing-email': 'Type in your email address.', 'missing-password': 'Type in a password.', 'weak-password': 'The password needs at least 6 characters.', 'too-many-requests': 'Too many tries. Wait a few minutes and try again.', 'popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this page and press the button again.', 'popup-closed-by-user': '', 'cancelled-popup-request': '', 'requires-recent-login': 'To be safe, sign out, sign in again and then delete the account within five minutes.',
};
const wait = ms => new Promise(r => setTimeout(r, ms));
const GIFTS = { '49100': [1], '0d5dd': [1], '3ba78': [2], '0ce91': [1, 800000], '9e017': [1], 'fa165': [1], '7fce6': [1], '7e203': [2], 'de883': [{ frame: 'supremedhv55', fork: 'fortyfact', shock: 'xtwo', brakes: 'saint' }] }; // what people were given, as riders.gift takes it: 1 the whole shop but the bikes with six stars, 2 those too, or a bike as its parts from the workshop, then cogs. Their names here: the first 20 bits of a hash of their email address, far too few to find the address with
export const gifted = async (mail, list = GIFTS) => list[[...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('dropline ' + mail.trim().toLowerCase())))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 5)] || [];
let kit = null, inside = () => {}, who = store.get('who'); // kit: Firebase, fetched the first time somebody wants to sign in, or at the start for someone who is. who: remembered, so that their riders are on the page before the network answers
riders.gift(...[who?.all].flat()); /* flat: before there were cogs in it, it was a single value */
const open = () => kit ??= (async () => {
  const [{ initializeApp }, A, F] = await Promise.all(['app', 'auth', 'firestore'].map(n => import(`../lib/firebase-${n}.js`))), app = initializeApp(FIREBASE), auth = A.getAuth(app), db = F.getFirestore(app), shelf = id => F.collection(db, 'users', id, 'riders');
  A.onAuthStateChanged(auth, u => {
    who = u && !u.isAnonymous ? { id: u.uid, mail: u.email } : null; /* a guest is not somebody with an account */ store.set('who', who); if (!who) { riders.gift(false); return riders.leave(); } const c = shelf(u.uid); if (u.email) gifted(u.email).then(all => { if (who?.id === u.uid) { who.all = all; store.set('who', who); riders.gift(...all); } });
    riders.enter(u.uid, { onSnapshot: (f, bad) => F.onSnapshot(c, { includeMetadataChanges: true }, f, e => { console.error(e); bad(); }), doc: id => ({ set: body => F.setDoc(F.doc(c, id), body) }) }).then(() => inside());
  });
  await auth.authStateReady(); return { A, F, app, auth, db, shelf }; // they may be signed in already, from another tab
})().catch(e => { kit = null; throw e; });
let live = null; const rooms = () => live ??= (async () => { const { app } = await open(), D = await import('../lib/firebase-database.js'), rt = D.getDatabase(app, LIVE); return { D, rt, at: p => D.ref(rt, p) }; })().catch(e => { live = null; throw e; });
const pass = async f => { await door.before(); const k = await open(), g = k.auth.currentUser, there = new Promise(r => { inside = r; }); await f(k); if (g?.isAnonymous) door.was = g; await Promise.race([there, wait(6000)]); }; // done when their riders have arrived
export const door = {
  can: SITES.includes(location.hostname) && !!FIREBASE.apiKey, async open() { await open(); }, kit: () => open(), base: `projects/${FIREBASE.projectId}/databases/(default)/documents`, // kit and base: for the leaderboard and the counter (board.js)
  before: async () => {}, was: null, async guest() { const k = await open(); if (!k.auth.currentUser) await k.A.signInAnonymously(k.auth); return k; }, async live() { const { auth } = await this.guest(), n = await rooms(); return Object.assign(n, { me: auth.currentUser.uid }); }, // before: to do before somebody becomes somebody else. was: the guest they were until then. guest and live: for the leaderboard and for rooms, where whoever has no account rides as a guest
  get who() { return this.can ? who : null; },
  google: () => pass(({ A, auth }) => A.signInWithPopup(auth, new A.GoogleAuthProvider().setCustomParameters({ prompt: 'select_account' }))), // always ask which one: the device may be shared
  enter: (mail, word) => pass(({ A, auth }) => A.signInWithEmailAndPassword(auth, mail, word)), join: (mail, word) => pass(({ A, auth }) => A.createUserWithEmailAndPassword(auth, mail, word)),
  async forgot(mail) { const { A, auth } = await open(); await A.sendPasswordResetEmail(auth, mail); },
  async leave() { await door.before(); const { A, auth } = await open(); await Promise.race([settled(), wait(3000)]); await A.signOut(auth); }, // the last cogs first. What does not get through stays in this browser and goes up the next time
  async wipe(first) { await door.before(); const { A, F, auth, shelf } = await open(), u = auth.currentUser, t = await u.getIdTokenResult(true); if (Date.parse(t.issuedAtTime) - Date.parse(t.authTime) > 28e4) throw { code: 'auth/requires-recent-login' }; // Firebase wants a fresh sign-in for this: ask before anything is gone
    const all = (await F.getDocs(shelf(u.uid))).docs; await first(all.map(d => d.id)); for (const d of all) await F.deleteDoc(d.ref); await A.deleteUser(u); store.set('riders:' + u.uid, undefined); },
  why(e) { const s = WHY[String(e?.code).replace('auth/', '')]; if (s === undefined) console.error(e); return s ?? 'That did not work. Check your connection and try again.'; },
};
