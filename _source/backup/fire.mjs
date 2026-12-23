/* Connexion à Firestore comme un appareil de l'équipage (connexion anonyme + clé du voyage).
   Config publique lue dans config.js (racine du dépôt de l'appli, ou CONFIG_JS).
   FIRESTORE_EMULATOR_HOST / FIREBASE_AUTH_EMULATOR_HOST : faux Firebase pour les tests. */
import { readFileSync } from 'node:fs';
import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, collection, getDocs, doc, setDoc, deleteDoc, writeBatch } from 'firebase/firestore';
import { getAuth, signInAnonymously, connectAuthEmulator } from 'firebase/auth';

export function readConfig(path) {
  const src = readFileSync(path, 'utf8');
  const cfg = {};
  for (const k of ['apiKey', 'authDomain', 'projectId', 'appId']) { const m = src.match(new RegExp(k + '\\s*:\\s*"([^"]+)"')); if (m) cfg[k] = m[1]; }
  return cfg;
}
export async function connect(cfg, key) {
  if (!key || !/^[A-Za-z0-9_-]{6,64}$/.test(key)) throw new Error('TRIP_KEY absente ou invalide');
  const app = initializeApp(cfg), db = getFirestore(app), auth = getAuth(app);
  if (process.env.FIRESTORE_EMULATOR_HOST) { const [h, p] = process.env.FIRESTORE_EMULATOR_HOST.split(':'); connectFirestoreEmulator(db, h, +p); }
  if (process.env.FIREBASE_AUTH_EMULATOR_HOST) connectAuthEmulator(auth, 'http://' + process.env.FIREBASE_AUTH_EMULATOR_HOST, { disableWarnings: true });
  await signInAnonymously(auth);
  const base = 'trips/' + key;
  return {
    uid: auth.currentUser.uid,
    async read(c) { const s = await getDocs(collection(db, base + '/' + c)); const o = {}; s.forEach(d => { o[d.id] = d.data(); }); return o; },
    async claimSkipper(code) { await setDoc(doc(db, base + '/skdev/' + auth.currentUser.uid), { code }); },
    async apply(c, saved, plan) {
      // écritures par lots de 400 (limite Firestore : 500 opérations par lot)
      const ops = [...plan.del.map(id => ['del', id]), ...plan.write.map(id => ['set', id])];
      for (let i = 0; i < ops.length; i += 400) {
        const b = writeBatch(db);
        for (const [op, id] of ops.slice(i, i + 400)) { const r = doc(db, base + '/' + c + '/' + id); op === 'del' ? b.delete(r) : b.set(r, saved[id]); }
        await b.commit();
      }
    },
    async close() { const { terminate } = await import('firebase/firestore'); await terminate(db); },
  };
}
