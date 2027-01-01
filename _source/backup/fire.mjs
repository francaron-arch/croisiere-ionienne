/* Accès à Firestore avec un compte de service (secret FIREBASE_SA du dépôt privé), sans passer
   par aucun lien ni code de l'appli. En temps normal le compte a seulement le rôle « Lecteur
   Cloud Datastore » ; le rôle « Utilisateur » est ajouté le temps d'une restauration.
   FIRESTORE_EMULATOR_HOST : faux Firebase pour les tests (aucun secret nécessaire). */
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

const { lots, VOY_FICHE } = createRequire(import.meta.url)('./lib.js');

export function connect() {
  let app, projet = process.env.GCLOUD_PROJECT || 'demo-ion27';
  const emulateur = !!process.env.FIRESTORE_EMULATOR_HOST;
  if (emulateur) app = initializeApp({ projectId: projet });
  else {
    let sa; try { sa = JSON.parse(process.env.FIREBASE_SA); } catch (_) { throw new Error('FIREBASE_SA absent ou illisible (coller tout le fichier JSON de la clé)'); }
    projet = sa.project_id;
    app = initializeApp({ credential: cert(sa), projectId: projet });
  }
  const db = getFirestore(app);
  /* écrit un plan { write, del } par lots ; chemin(id) donne le document */
  const ecrire = async (plan, saved, chemin) => {
    const ops = [...plan.del.map(id => ['del', id]), ...plan.write.map(id => ['set', id])];
    // un effacement ne pèse que son chemin ; une fiche, sa taille (les photos sont dedans)
    for (const lot of lots(ops, ([op, id]) => 200 + (op === 'set' ? Buffer.byteLength(JSON.stringify(saved[id]) || '') : 0))) {
      const b = db.batch();
      for (const [op, id] of lot) { const r = db.doc(chemin(id)); op === 'del' ? b.delete(r) : b.set(r, saved[id]); }
      await b.commit();
    }
  };
  return {
    projet, emulateur,
    /* les voyages (clés des liens), y compris ceux sans document propre ; la recette est ignorée,
       sauf pour les retours (avecRecette) : c'est là que François essaie le bouton */
    async trips(avecRecette) { return (await db.collection('trips').listDocuments()).map(d => d.id).filter(id => avecRecette || !id.startsWith('rec_')); },
    /* les inscrits avec Google (#535), recette ignorée : portes/<clé>/membres */
    async portes() { return (await db.collection('portes').listDocuments()).map(d => d.id).filter(id => !id.startsWith('rec_')); },
    async membres(k) { return (await db.collection('portes/' + k + '/membres').get()).docs.map(d => ({ uid: d.id, ...d.data() })); },
    async read(k, c) { const s = await db.collection('trips/' + k + '/' + c).get(); const o = {}; s.forEach(d => { o[d.id] = d.data(); }); return o; },
    /* propriétaire Google du voyage (identifiant technique) ; lu seul, sans ouvrir le reste de « meta » */
    async owner(k) { const s = await db.doc('trips/' + k + '/meta/owner').get(); return s.exists ? String(s.data().uid || '') : ''; },
    /* remet le propriétaire (#308) par « create », qui refuse d'écraser ; rend faux si la fiche existe déjà */
    async setOwner(k, uid) {
      try { await db.doc('trips/' + k + '/meta/owner').create({ uid }); return true; } catch (e) { if (e && e.code === 6) return false; throw e; }
    },
    /* petits dossiers rangés à la racine (RACINE, lib.js) ; remis un par un par « create » : jamais d'écrasement */
    async racine(c) { const o = {}; (await db.collection(c).get()).forEach(d => { o[d.id] = d.data(); }); return o; },
    async setRacine(c, id, d) { try { await db.doc(c + '/' + id).create(d); return true; } catch (e) { if (e && e.code === 6) return false; throw e; } },
    /* supprime les vues visiteur (pub/<clé>) d'un voyage, reconnues à l'empreinte que les règles exigent ;
       « ancien » : clé connue de la copie, pour une vue publiée sans empreinte. Rend le nombre supprimé. */
    async purgeVitrines(k, ancien) {
      const h = createHash('sha256').update(k).digest('hex');
      const refs = new Map((await db.collection('pub').where('kh', '==', h).get()).docs.map(d => [d.id, d.ref]));
      if (ancien && !refs.has(ancien)) { const d = await db.doc('pub/' + ancien).get(); if (d.exists && !d.data().kh) refs.set(ancien, d.ref); }
      for (const r of refs.values()) await r.delete();
      return refs.size;
    },
    /* les voyages passés (#408), recette ignorée comme pour trips */
    async voyages() { return (await db.collection('voyages').listDocuments()).map(d => d.id).filter(id => !/^rec[-_]/.test(id)); },
    /* un voyage passé : sa fiche et tous ses dossiers, même ceux que cet outil ne connaît pas encore */
    async voyage(id) {
      const r = db.doc('voyages/' + id), f = await r.get(), o = { [VOY_FICHE]: f.exists ? { [id]: f.data() } : {} };
      for (const c of await r.listCollections()) { o[c.id] = {}; (await c.get()).forEach(d => { o[c.id][d.id] = d.data(); }); }
      return o;
    },
    async applyVoyage(id, c, saved, plan) { await ecrire(plan, saved, x => c === VOY_FICHE ? 'voyages/' + id : 'voyages/' + id + '/' + c + '/' + x); },
    async apply(k, c, saved, plan) { await ecrire(plan, saved, id => 'trips/' + k + '/' + c + '/' + id); },
  };
}
/* date Firestore passée par le JSON d'une copie ({_seconds, _nanoseconds}) : rendue telle qu'elle était. Hors des bornes
   permises, ce n'en est pas une (n'importe qui peut écrire ces deux champs) : laissée telle quelle, sinon elle bloquerait toute la copie */
export const revivre = (_, v) => v && typeof v === 'object' && Object.keys(v).length === 2 && Number.isInteger(v._seconds) && Number.isInteger(v._nanoseconds) && v._seconds >= -62135596800 && v._seconds <= 253402300799 && v._nanoseconds >= 0 && v._nanoseconds < 1e9 ? new Timestamp(v._seconds, v._nanoseconds) : v;
/* message d'erreur sans chemin de document : un chemin contient la clé du voyage */
export function fail(e) {
  console.error(e && e.code === 7 ? 'Accès refusé : pour restaurer, ajouter le rôle « Utilisateur Cloud Datastore » au compte de service.' : 'Erreur Firebase' + (e && e.code !== undefined ? ' (code ' + e.code + ')' : ' : ' + String(e && e.message).replace(/(trips|pub|vues|voyages|acces|histoire|declares|createurs|skippers|portes|attendus|comptes)\/\S+/g, '$1/…').replace(/\S+@\S+/g, '…')));
  process.exit(1);
}
