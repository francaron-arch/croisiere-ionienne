/* Accès à Firestore avec un compte de service (secret FIREBASE_SA du dépôt privé), sans passer
   par aucun lien ni code de l'appli. En temps normal le compte a seulement le rôle « Lecteur
   Cloud Datastore » ; le rôle « Utilisateur » est ajouté le temps d'une restauration.
   FIRESTORE_EMULATOR_HOST : faux Firebase pour les tests (aucun secret nécessaire). */
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const { lots } = createRequire(import.meta.url)('./lib.js');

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
  return {
    projet, emulateur,
    /* les voyages (clés des liens), y compris ceux sans document propre ; la recette est ignorée,
       sauf pour les retours (avecRecette) : c'est là que François essaie le bouton */
    async trips(avecRecette) { return (await db.collection('trips').listDocuments()).map(d => d.id).filter(id => avecRecette || !id.startsWith('rec_')); },
    async read(k, c) { const s = await db.collection('trips/' + k + '/' + c).get(); const o = {}; s.forEach(d => { o[d.id] = d.data(); }); return o; },
    /* propriétaire Google du voyage (identifiant technique) ; lu seul, sans ouvrir le reste de « meta » */
    async owner(k) { const s = await db.doc('trips/' + k + '/meta/owner').get(); return s.exists ? String(s.data().uid || '') : ''; },
    /* remet le propriétaire (#308) par « create », qui refuse d'écraser ; rend faux si la fiche existe déjà */
    async setOwner(k, uid) {
      try { await db.doc('trips/' + k + '/meta/owner').create({ uid }); return true; } catch (e) { if (e && e.code === 6) return false; throw e; }
    },
    /* supprime les vues visiteur (pub/<clé>) d'un voyage, reconnues à l'empreinte que les règles exigent ;
       « ancien » : clé connue de la copie, pour une vue publiée sans empreinte. Rend le nombre supprimé. */
    async purgeVitrines(k, ancien) {
      const h = createHash('sha256').update(k).digest('hex');
      const refs = new Map((await db.collection('pub').where('kh', '==', h).get()).docs.map(d => [d.id, d.ref]));
      if (ancien && !refs.has(ancien)) { const d = await db.doc('pub/' + ancien).get(); if (d.exists && !d.data().kh) refs.set(ancien, d.ref); }
      for (const r of refs.values()) await r.delete();
      return refs.size;
    },
    async apply(k, c, saved, plan) {
      const ops = [...plan.del.map(id => ['del', id]), ...plan.write.map(id => ['set', id])];
      // un effacement ne pèse que son chemin ; une fiche, sa taille (les photos sont dedans)
      for (const lot of lots(ops, ([op, id]) => 200 + (op === 'set' ? Buffer.byteLength(JSON.stringify(saved[id]) || '') : 0))) {
        const b = db.batch();
        for (const [op, id] of lot) { const r = db.doc('trips/' + k + '/' + c + '/' + id); op === 'del' ? b.delete(r) : b.set(r, saved[id]); }
        await b.commit();
      }
    },
  };
}
/* message d'erreur sans chemin de document : un chemin contient la clé du voyage */
export function fail(e) {
  console.error(e && e.code === 7 ? 'Accès refusé : pour restaurer, ajouter le rôle « Utilisateur Cloud Datastore » au compte de service.' : 'Erreur Firebase' + (e && e.code !== undefined ? ' (code ' + e.code + ')' : ' : ' + String(e && e.message).replace(/(trips|pub)\/\S+/g, '$1/…')));
  process.exit(1);
}
