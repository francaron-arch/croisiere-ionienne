# Partager et garder un voyage passé (v3.0.0, lot « partager et garder »)

Demandé par François le 26/12/2026 : « Fais une grosse version 3.0.0, relis bien tout plusieurs fois. » Tickets 401 (retirer une photo), 402 (partager), 403 (garder pour la mer), dans cet ordre : le retrait existe avant le partage.

## But
Une personne qui figure sur une photo la fait disparaître seule. Le skipper ouvre un voyage à ceux qui y étaient, par un lien qui ne sert à rien aux autres. Chacun peut emporter un voyage en mer, sans réseau. La croisière 2027 ne change pas.

## Ce qui change
Code neuf dans `_source/v3/` (recette seulement, éteint sans `V3`). Aucune règle Firestore nouvelle : celles de la section 3.0 suffisent.

| Fichier | Rôle |
|---|---|
| `voyage-retrait.js` | Retirer, annuler, écran des demandes du skipper, suivi en direct des photos. |
| `voyage-partage.js` | Écran « Partager » d'un voyage, écran « Par personne », lien direct, écran de refus, compte utilisé. |
| `voyage-garder.js` | Copie du téléphone : garder, reprendre, vérifier, effacer. |
| `voyage-regles.js` | Fonctions pures des trois tickets (adresse, lien, délai d'annulation, état d'une copie, décision après un refus). Testées par `unit.js`. |
| `voyage-lecture.js`, `voyages-liste.js`, `voyage-moteur.js`, `voyage-memoire.js` | Points d'entrée, boutons, mêmes refus en mémoire. |
| `fb/voyages.js`, `fb/entree.js` | Fonctions d'accès à ajouter (ci-dessous), d'accord avec le fil des bases. |

**Fonctions d'accès à ajouter**, mêmes contrats que les autres (serveur seulement, un essai, erreur réduite à un code) :
- `cacher(v, id)` : pose `auteurs/<moi>` = `{a}` s'il manque, puis, dans un second envoi, `cachee`, `cacheePar`, `cacheeAt` (heure du serveur) et rien d'autre. Propriétaire : `cachee` seul, sans nom.
- `annulerCacher(v, id)` : la même personne, dans les dix minutes ; le serveur juge.
- `suivrePhotos(v, mien, f, err)` : suivi en direct, avec les deux filtres pour un désigné ; ignore les réponses venues de la mémoire (hors ligne, elles sont vides) ; rend de quoi arrêter.
- `cachees(v)` : les photos cachées d'un voyage, pour son propriétaire.
- `tousAcces()` : tous les accès que j'ai donnés, en une demande ; `mesAcces()` : les voyages où je suis désigné, même si leur fiche ne se lit pas.
- `ouvrirVoyages` utilisable sans clé d'invitation, pour une personne désignée qui n'est pas de la croisière 2027.

### 1. Retirer une photo
- Bouton « Retirer cette photo » dans la photo en grand, pour toute personne du voyage. Confirmation dans l'écran : elle disparaît pour tous ; « le skipper verra que la demande vient de toi » (pas pour le skipper lui-même) ; « les copies de sécurité la gardent encore un mois environ ».
- Sans réseau : « Il faut du réseau », rien n'est mis en attente. Réponse tardive : on relit la photo avant de dire quoi que ce soit.
- Après l'accord du serveur : vignette, grande image, couverture du voyage et de la liste partent de l'écran et de la mémoire, et de la copie du téléphone. Une ligne « Photo retirée · Annuler » reste dix minutes (un peu moins que la limite du serveur), tant que l'appli n'est pas fermée. Trop tard : « demande au skipper ».
- Déjà retirée par quelqu'un d'autre : même disparition, sans « Annuler ».
- Les autres téléphones qui ont le voyage ouvert suivent les photos en direct : elle disparaît sans recharger, même affichée en grand.
- Skipper : « Demandes de retrait » dans le voyage, et un repère sur la carte du voyage dans la liste. Une ligne par photo : vignette, qui, quand, « Effacer » ou « Remettre ». Avant d'agir, la photo est relue : si la demande a changé, la ligne est redessinée et rien n'est écrit. « Effacer » : `retraits/<id>`, puis `photos` et `grandes`, dans le même envoi ; ne revient ni par une relance d'import, ni par une restauration. « Remettre » efface aussi le nom et la date.
- Couverture : première vedette visible, sinon un fond simple ; dans la liste, les vedettes suivantes sont essayées.

### 2. Partager
- Entrée « Partager » dans un voyage (skipper) ; entrée « Par personne » dans « Mes voyages » : une adresse, ses voyages à cocher. Les deux lisent et écrivent les mêmes fiches `acces`. Chaque case part seule, tout de suite ; en cas de raté, l'écran relit et montre ce qui est vrai.
- Adresse : minuscules, espaces ôtés, forme vérifiée avant l'envoi ; faute de frappe courante du domaine signalée (« gmial.com »). Une adresse déjà désignée n'est comptée qu'une fois.
- Avant le premier accès d'un voyage : rappel de prévenir les personnes visibles, enfants compris.
- L'écran dit : « seules les personnes désignées peuvent ouvrir », combien de photos seront vues, combien restent fermées, combien sont retirées ; et si le voyage est en cours de remplacement, que personne ne le lit pour l'instant.
- Lien : `…/#voy=<identifiant du voyage>` (tiré au hasard, jamais envoyé au serveur du site). Le téléphone propose de l'envoyer (partage du téléphone, sinon copie) avec une phrase sans titre, ni date, ni lieu : le message peut être transféré. L'appli n'envoie rien elle-même.
- À l'ouverture : la fin de l'adresse est lue, gardée jusqu'à l'ouverture du voyage (elle survit à la connexion Google et à un rechargement), puis ôtée de l'adresse. Appli déjà ouverte : le lien ouvre le voyage sans recharger. Fonctionne sans invitation 2027 et sur le téléphone d'un visiteur ; ne donne aucun droit et n'inscrit personne.
- Refus : un seul écran, que le voyage existe ou non : « Ce voyage ne peut pas s'ouvrir avec ce compte », le compte utilisé (à donner au skipper), « Changer de compte ». Ni titre, ni nombre ; le titre de l'onglet ne change jamais.
- Pas de réseau : phrase à part, « Réessayer ».
- « Mes voyages » montre le compte connecté, « Changer de compte » et « Se déconnecter » à toute personne connectée.

### 3. Garder pour la mer
- « Garder sur ce téléphone » dans un voyage complet, pour toute personne du voyage. Avant : poids estimé (somme de `po`), place libre si le téléphone la donne. Pendant : « 7 photos sur 13 ». Après : « Complet », ou « 12 photos manquent · Reprendre ».
- Rangement : base IndexedDB à part (`voyages-gardes`, `voyages-gardes-rec` en recette), hors des copies `ion27-` que les mises à jour vident. Une clé par compte Google et par voyage. Contenu : ce que la personne a le droit de voir, passé par les mêmes filtres à l'écriture et à la relecture ; jamais les notes réservées au skipper, ni une adresse.
- « Complet » se calcule sur les images vraiment présentes, jamais sur une marque.
- Reprise : seules les images absentes ou changées sont relues.
- Lecture : hors ligne, la copie tout de suite. En ligne, le serveur d'abord ; sans réponse au bout de quatre secondes, la copie, avec la ligne « copie du téléphone », et la vérification continue derrière.
- À chaque ouverture de « Mes voyages » avec réseau, les copies de ce compte sont vérifiées et mises à jour : une photo cachée, fermée ou effacée quitte la copie ; une nouvelle photo compte comme manquante.
- Effacement de la copie seulement si le serveur répond que l'accès n'existe plus : fiche refusée **et** `mesAcces()` répond sans ce voyage, avec le même compte avant et après ; ou, pour le propriétaire, voyage effacé. Panne, réseau muet, délai, quota, session absente, règles absentes : rien ne bouge. Fiche refusée mais accès toujours là (voyage en cours de remplacement) : la copie reste.
- Téléphone plein : place vérifiée avant (marge gardée pour les mises à jour de l'appli) ; en cas de refus en route, les images de cet essai sont rendues, message clair, rien d'autre n'est touché.
- « Ne plus garder » rend la place. « Se déconnecter » efface, après accord, les copies de ce compte ; « Changer de compte » les laisse, invisibles de l'autre compte.
- L'écran dit : « Un téléphone jamais reconnecté garde sa copie. »
- La carte hors ligne est le dessin simple, déjà dans la page.

## Choix pris sans attendre (faciles à changer, notés aux tickets)
- « Annuler » vit le temps de l'appli ouverte, pas après sa fermeture.
- Ouvrir ou fermer une photo se fera avec « choisir les photos » (ticket 404) : ici, on montre seulement les nombres.
- L'écran « qui peut lire » du menu du skipper (ticket 395) reste pour l'essai ; il disparaîtra au profit de « Partager » quand le lot sera relu.
- Google seulement ; garder est permis à toutes les personnes du voyage.
- « Se déconnecter » efface les copies de ce compte.

## Ce qui pourrait casser
- La croisière 2027 : même démarrage, aucune connexion demandée par son lien ; prouvé par la suite entière, `V3` éteint puis allumé.
- Le « retour » d'Android : chaque nouvel écran entre dans la pile de « Mes voyages ».
- L'adresse de la page : la feuille de route, l'aperçu et le changement d'invitation y touchent aussi.
- Relance d'import pendant un partage, une demande de retrait ou une copie.
- Essai « rien ne reste sur le téléphone » (E3976) : inchangé pour un voyage non gardé.

## Cas tordus et ce qu'on attend
| Cas | Attendu |
|---|---|
| Double toucher sur Retirer, Désigner, Garder | un seul envoi |
| Deux personnes retirent la même photo | une ligne chez le skipper, aucune erreur |
| Le skipper décide pendant que la personne annule | le premier l'emporte, l'autre voit l'état réel |
| Accès retiré pendant la lecture | retour à la liste, message commun, copie effacée |
| Accès retiré puis remis | le voyage revient ; la copie est à refaire |
| Compte changé dans un autre onglet pendant une copie | la copie s'arrête, rien n'est rangé sous le mauvais compte |
| Lien d'un voyage de la recette ouvert dans la vraie appli | même refus |
| Mise à jour de l'appli pendant une copie | la copie reprend |
| Navigateur sans rangement (navigation privée) | « Ce téléphone ne permet pas de garder un voyage » |

## Tests
- Unitaires : adresse, lien, délai d'annulation, état d'une copie, décision après chaque code d'erreur, une vedette retirée.
- Émulateur, vraies règles (`partager-emu.mjs`) : cacher sans `auteurs`, cacher deux fois, remettre la photo d'une autre personne, annuler après dix minutes (refusés) ; accès retiré pendant la lecture ; adresse avec majuscules ; accès retiré puis remis ; restauration après un retrait ; suivi en direct à deux comptes.
- Écran (`voyages-e2e.js`) : parcours des trois tickets, skipper et désigné, sans réseau, réseau muet, téléphone plein, changement de compte, mise à jour de l'appli ; 320 × 568, couché, sombre.
- Deux téléphones, vraie page et fausse base (`emu-e2e.js`) : l'un cache, l'autre ne la voit plus sans recharger ; lien transféré à une personne non désignée.
- Mêmes scénarios de droits sur la base en mémoire et sur l'émulateur.

## Bilan (après le push)
À écrire.
