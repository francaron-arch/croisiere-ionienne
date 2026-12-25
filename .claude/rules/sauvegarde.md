---
paths:
  - "_source/backup/**"
---
# Sauvegarde et restauration

- Batch GitHub Actions chaque lundi 3 h UTC dans le dépôt **privé** `francaron-arch/croisiere-ionienne-sauvegardes` (le dépôt de l'appli est public : jamais de copie, de clé ni de donnée personnelle ici). Code dans `_source/backup/` (lib.js pur et testé, fire.mjs, backup.mjs, restore.mjs, rotate.mjs, repetition.mjs, retours.mjs) ; modèles des workflows dans `_source/backup/workflows/`, à recopier dans le dépôt privé quand ils changent.
- Copies en releases privées `sauvegarde-AAAA-MM-JJ` ; purge des copies de plus de 31 jours en gardant toujours les 4 dernières ; échec volontaire (mail à François) si la précédente a plus de 9 jours. Journal : nombres seulement.
- Accès : compte de service Google, secret `FIREBASE_SA` du dépôt privé, saisi par François et jamais vu par Claude. Rôle « Lecteur Cloud Datastore » en temps normal ; pour restaurer, François ajoute le temps de l'opération le rôle « Utilisateur Cloud Datastore ». Tous les voyages sont copiés (sauf la recette), sans avoir à donner de lien ni de code. **Une copie contient les clés des liens** (pas le code skipper) : elle ne sort jamais du dépôt privé.
- Restauration : quand François le demande, lancer le workflow « Restaurer » (`gh api -X POST repos/francaron-arch/croisiere-ionienne-sauvegardes/actions/workflows/restaurer.yml/dispatches -f ref=main -f 'inputs[copie]=derniere' -f 'inputs[parties]=ideas'`, ici les idées seules), puis vérifier le journal. De préférence par parties : « tout » (valeur par défaut) remet tous les dossiers **que la copie connaît** et laisse les autres (#114) ; un dossier présent mais vide dans la copie est vidé. La restauration touche tous les voyages de la copie. Partie retirée de l'appli (`exp`, `shop`) : le dire à François avant, rien ne s'afficherait. Il copie l'état actuel avant de restaurer.
- **Répétition** (`repetition.yml`, le 2 du mois, depuis le 24/12) : la dernière copie est restaurée sur un faux Firebase, relue et comparée (`repetition.mjs`) ; sans accès à la vraie base ; un échec envoie un mail à François.
- **Retours** (`retours.yml`, toutes les deux heures depuis le 25/12) : copie le dossier `retours`, puis `retours.py` crée un ticket par nouveau retour (secret `SUIVI_TOKEN` du dépôt privé), sans Claude ; la suite est dans la compétence `chantier`.
- Au point mensuel : vérifier la date de la dernière release et le résultat de la répétition, puis donner à François les cinq lignes de `python3 _source/scripts/mesures.py` (fréquence, délai, échecs, temps de retour, bugs trouvés).
- Test : `npm run test:backup` (émulateur Firestore, Java nécessaire ; lance aussi les règles du skipper, `owner-emu.mjs`).
