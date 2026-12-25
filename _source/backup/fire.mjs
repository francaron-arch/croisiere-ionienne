/* Accès à Firestore avec un compte de service (secret FIREBASE_SA du dépôt privé), sans passer
   par aucun lien ni code de l'appli. En temps normal le compte a seulement le rôle « Lecteur
   Cloud Datastore » ; le rôle « Utilisateur » est ajouté le temps d'une restauration.
   FIRESTORE_EMULATOR_HOST : faux Firebase pour les tests (aucun secret nécessaire). */
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

export function connect() {
  let app;
  if (process.env.FIRESTORE_EMULATOR_HOST) app = initializeApp({ projectId: process.env.GCLOUD_PROJECT || 'demo-ion27' });
  else {
    let sa; try { sa = JSON.parse(process.env.FIREBASE_SA); } catch (_) { throw new Error('FIREBASE_SA absent ou illisible (coller tout le fichier JSON de la clé)'); }
    app = initializeApp({ credential: cert(sa), projectId: sa.project_id });
  }
  const db = getFirestore(app);
  return {
    /* les voyages (clés des liens), y compris ceux sans document propre ; la recette est ignorée,
       sauf pour les retours (avecRecette) : c'est là que François essaie le bouton */
    async trips(avecRecette) { return (await db.collection('trips').listDocuments()).map(d => d.id).filter(id => avecRecette || !id.startsWith('rec_')); },
    async read(k, c) { const s = await db.collection('trips/' + k + '/' + c).get(); const o = {}; s.forEach(d => { o[d.id] = d.data(); }); return o; },
    /* propriétaire Google du voyage (identifiant technique) ; lu seul, sans ouvrir le reste de « meta » */
    async owner(k) { const s = await db.doc('trips/' + k + '/meta/owner').get(); return s.exists ? String(s.data().uid || '') : ''; },
    async apply(k, c, saved, plan) {
      // écritures par lots de 400 (limite Firestore : 500 opérations par lot)
      const ops = [...plan.del.map(id => ['del', id]), ...plan.write.map(id => ['set', id])];
      for (let i = 0; i < ops.length; i += 400) {
        const b = db.batch();
        for (const [op, id] of ops.slice(i, i + 400)) { const r = db.doc('trips/' + k + '/' + c + '/' + id); op === 'del' ? b.delete(r) : b.set(r, saved[id]); }
        await b.commit();
      }
    },
  };
}
/* message d'erreur sans chemin de document : un chemin contient la clé du voyage */
export function fail(e) {
  console.error(e && e.code === 7 ? 'Accès refusé : pour restaurer, ajouter le rôle « Utilisateur Cloud Datastore » au compte de service.' : 'Erreur Firebase' + (e && e.code !== undefined ? ' (code ' + e.code + ')' : ' : ' + String(e && e.message).replace(/trips\/\S+/g, 'trips/…')));
  process.exit(1);
}
