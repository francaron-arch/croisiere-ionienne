# Corriger et compléter un voyage passé (v3.0.0, lot « corriger et ajouter »)

Demandé par François le 26/12/2026. Tickets 404 (choisir les photos), 405 (corriger étapes et trajets), 406 (ajouter une photo ou une note), dans cet ordre. Toutes les photos importées entrent fermées : rien ne se partage vraiment sans le 404.

## But
Le skipper ouvre les photos qu'il veut montrer et corrige ce qui a été supposé. Les personnes désignées complètent le voyage. La croisière 2027 ne change pas.

## Ce qui change
Code neuf dans `_source/v3/` seulement (recette, éteint sans `V3`).

| Fichier | Rôle |
|---|---|
| `voyage-corrige-regles.js` | Fonctions pures : choix et vedettes, rattachement, corrections d'une journée, chemin en mer, résumé du voyage, numéros et nom d'un ajout. Testées par `unit.js`. |
| `voyage-ecrire.js` | Une seule fonction d'envoi des corrections : relit, compare le numéro de version, écrit, garde de quoi annuler. |
| `voyage-choix.js` | Écran « Choisir les photos ». |
| `voyage-corriger.js` | Écran « Corriger la journée » et son point sur la carte. |
| `voyage-ajouts.js` | Bouton orange, brouillon, liste des ajouts, retirer, annuler. |
| `voyage-moteur.js`, `voyage-format.js` | Une relance d'import garde ce qui a été fait dans l'appli. |
| `fb/voyages.js`, `voyage-memoire.js` | Fonctions d'accès (ci-dessous) et leur double en mémoire. |

**Règles Firestore** : trois précisions, demandées au lot des bases avant le collage unique : l'auteur lit la marque « retiré » de ses numéros et un numéro encore libre ; un numéro marqué ne se recrée pas. Le reste (champs des ajouts, filtre « non caché », écritures du propriétaire) est déjà prévu.

**Accès ajoutés** : `corriger(v, ecritures, attendus)` (transaction : chaque document attendu a encore le numéro `rev` vu, sinon `change` et rien n'est écrit) ; `ajouts(v, mien)` (une personne désignée liste avec le filtre « non caché ») ; `ajouter`, `oterAjout` (marque et suppression dans le même envoi), `cacherAjout`, `marqueAjout` ; `decider` accepte aussi un ajout.

### Données
Champs facultatifs, aucun numéro de format changé :
- `rev` (nombre) sur une journée, un lieu, la fiche : monte à chaque correction faite dans l'appli. Une journée, un lieu ou des vedettes avec `rev` ne sont plus remplacés par une relance d'import, et le bilan le dit.
- `place` sur une photo déplacée (la relance garde son jour, son étape, son lieu, son ordre) ; `ajoutee` sur une photo ajoutée dans l'appli (la relance ne la retire jamais). Les deux entrent dans la liste `DROITS` et dans le filtre de relecture.
- `equipage/<compte>` `{nom}` : le nom que le skipper donne à une personne qui a ajouté quelque chose.

### 1. Choisir les photos (404)
- Depuis le voyage (skipper, jamais sur une copie du téléphone) : « Choisir les photos ». Jour par jour, lieu par lieu, chaque photo dit « Montrée » ou « Toi seul ». Un lieu sans photo dit « Aucune photo ici » avec « Ajouter une photo ».
- Toucher une photo : montrer ou refermer, mettre en couverture (trois au plus, toutes montrées ; la quatrième dit d'en retirer une ; refermer une couverture l'en retire), photo du jour, ranger ailleurs (étape ou jour entier), retirer (geste du 401).
- Photo proposée « pour toi seul » : sa raison est montrée et il faut confirmer. Jamais de « tout montrer ».
- « Annuler » défait la dernière action, puis la précédente. Sans réseau : rien ne part, c'est écrit.
- Ajout du skipper : plusieurs photos d'un coup, refaites par le téléphone (ni position ni date), montrées tout de suite, marquées `ajoutee` ; la place prise est affichée, plafond de 400 photos par voyage.

### 2. Corriger une journée (405)
- Depuis la journée : « Corriger ». Titre, note, transport, vent, houle, milles. Étapes : nom, lieu, type, heure, note, transport du trajet, monter, descendre, retirer, ajouter.
- Carte simple avec zoom : toucher ajoute un point, le glisser le déplace. Un lieu partagé par d'autres étapes n'est pas déplacé : un nouveau lieu est créé pour celle-ci.
- Trajet à la voile : milles saisis ; sans nombre, « à vérifier ».
- Une correction porte la preuve « saisi » et retire la supposition correspondante de « À vérifier ».
- Chaque envoi recalcule le résumé de la fiche (milles, étapes, centre, météo).
- Changé ailleurs entre-temps : « Cette journée a changé sur un autre appareil », la version du serveur est montrée, puis « Appliquer quand même ma modification » ou « Garder la leur ».
- Retirer une étape garde ses photos (elles passent dans « Autres photos du jour ») ; « Annuler » la remet avec elles.

### 3. Ajouter (406)
- Bouton orange « Ajouter » sur le voyage et la journée, pour les personnes désignées : photos et note, jour et étape, nom. Au premier ajout : « le skipper verra ton adresse, les autres seulement ton nom ».
- Un ajout = un document `ajouts/<compte>_NN`. Le numéro est choisi à la création du brouillon : un renvoi ne double pas. 20 photos par personne et par voyage, contrôlé à l'écran.
- Brouillon dans une base du téléphone à part, par compte et par voyage : « pas encore envoyé », un seul envoi au retour du réseau. Refus : c'est dit, le texte reste affiché et copiable. Il est effacé à l'envoi et à la déconnexion.
- Affichage dans la journée : « ajouté par <nom> » : celui que le skipper a donné, sinon celui de la personne suivi de « (nom donné par elle) ».
- L'auteur ou le skipper retire (marque et suppression ensemble) ; « Annuler » le réécrit sous un numéro neuf. Une autre personne a « Retirer cette photo » (cachée, avec l'écran des demandes du skipper).
- Les ajouts ne sont pas dans la copie pour la mer : l'écran le dit. Ticket de suite.

## Corrigé après la relecture du plan (remplace ce qui précède en cas d'écart)
- **Pas de chemin en mer calculé** : la côte de la carte simple n'a pas la plupart des îles, un trait la traverserait en se disant sûr. Repli prévu par la consigne : milles saisis à la main, avec la distance à vol d'oiseau proposée et nommée comme telle. Le chemin en mer part dans un ticket pour après.
- Réordonner ou retirer une étape ôte le tracé et les milles des trajets qui changent de départ : « à vérifier ». Le total est recalculé depuis les journées.
- **Conflits** : `rev` est une marque neuve à chaque écriture (pas un compteur). L'envoi relit le voyage, applique la correction sur ce qui est en base, vérifie la marque du document visé et le `maj` de la fiche ; si seule la fiche a bougé, il recommence sans déranger.
- **Choix du skipper** (couvertures, photo du jour) : marqués `choisi`, séparés de `rev`. Seules les couvertures encore visibles comptent dans les trois.
- **Relance d'import** : ne supprime ni un document marqué `rev`, ni un lieu cité par une journée gardée, ni une photo `ajoutee` ; relit après la confirmation ; recalcule le résumé sur le contenu réel ; ne remet pas dans « À vérifier » un point déjà corrigé.
- **Restauration** (`_source/backup/lib.js`, hors `_source/v3/`) : une photo `ajoutee` et sa grande image ne sont jamais supprimées.
- **Ajouts** : numéro choisi au moment de l'envoi, dans la transaction (libre : écrit ; même contenu : déjà passé ; sinon le suivant). Filtre de relecture propre (`cleanVAjouts`). Lus jour par jour, à l'ouverture de la journée. Image réduite à 150 000 signes. Une écriture par photo, délai long.
- **Skipper qui retire l'ajout d'un autre** : il est caché (« Annuler » le montre), puis « Effacer » dans les photos retirées. L'auteur qui retire le sien supprime ; « Annuler » le réécrit.
- **Photos du skipper** : avant l'envoi, « Ajouter et montrer » ou « Ajouter pour moi seul ».
- **Brouillon** : base du téléphone à part (`-rec` en recette), effacée à la déconnexion (après avertissement) et par « Ne plus essayer la 3.0 » ; envoyé seulement avec le même compte ; un brouillon refusé reste lisible depuis « Mes voyages ».
- **Annuler** n'écrit que les champs changés, jamais `cachee`, et échoue si le document a disparu.

## Choix pris sans attendre
- Les photos du skipper vont avec celles du voyage (pas dans `ajouts`, réservé aux personnes désignées) : pas de limite à 20 ni à 100 pour lui.
- Le skipper écrit ses notes dans la journée ou l'étape.

## Ce qui pourrait casser
- La croisière 2027 : aucun fichier commun touché ; suite entière `V3` éteint puis allumé.
- Une relance d'import après des corrections ou des ajouts.
- Le « retour » d'Android depuis chaque nouvel écran (saisie en cours : demander avant de la perdre).
- Le suivi en direct des photos qui redessine pendant une saisie.
- La copie du téléphone après une correction (`maj` de la fiche monte).

## Cas tordus et ce qu'on attend
| Cas | Attendu |
|---|---|
| Double toucher sur Montrer, Enregistrer, Envoyer | un seul envoi |
| Deux appareils du skipper sur la même journée | le second voit la version de l'autre et choisit |
| Annuler après une correction faite ailleurs | rien n'est écrasé : « changé entre-temps » |
| Envoi dont la réponse se perd | on relit avant de parler, pas de doublon |
| Accès retiré pendant la saisie d'un ajout | refus dit, texte récupérable |
| Deux personnes ajoutent en même temps | les deux ajouts |
| Photo retirée (401) pendant qu'on la choisit | elle quitte l'écran |
| Voyage en remplacement ou en effacement | pas d'ajout, message |
| Position impossible, nom trop long, texte avec lien | refusés ou nettoyés par le filtre existant |

## Tests
- Unitaires : vedettes et choix, rattachement, milles par moyen de transport, ordre des étapes, distance à vol d'oiseau, annulations successives, numéros d'ajout, nom affiché, relance d'import qui garde les corrections.
- Émulateur, vraies règles (`corriger-emu.mjs`) : désigné lit une photo fermée (refusé), écrit une journée (refusé), modifie l'ajout d'un autre (refusé), usurpe un numéro (refusé) ; ajout, retrait, annulation ; conflit de version ; restauration.
- Écran (`voyages-e2e.js`) : un parcours par ticket, skipper puis désigné, hors ligne puis retour, deux appareils, 320 × 568, sombre, retour d'Android.

## Bilan (après le push)

26/12/2026, branche `claude/project-thread-w4c3py`, recette 2.27.10 fusionnée. Pas en recette.
- Fait : #404, #405, #406. Pas fait : le chemin en mer calculé (ticket #444). Restes : #445, #446.
- Essayé : 212 unitaires, les essais d'écran des voyages, les essais avec les vraies règles (émulateur). La suite de la croisière n'a pas été passée en entier ici (65 essais sur 244, sans échec, puis arrêtée) : aucun fichier de la vraie appli ne change.
- Deux tours de relecture (testeur, sécurité). Ils ont trouvé des pertes de données que les essais écrits d'abord ne voyaient pas : saisie au doigt, ajout jeté, journée effacée, milles perdus. À retenir : essayer une saisie par de vrais touchers et de vraies frappes, pas en posant les valeurs.
- Les derniers correctifs du second tour n'ont pas eu de troisième relecture.

En production le 27/12 avec la 3.0.8 (étiquette `prod/20261227-173605-v3.0.8`).
