# Partager et garder un voyage passé (v3.0.0, lot « partager et garder »)

Demandé par François le 26/12/2026 : « Fais une grosse version 3.0.0, relis bien tout plusieurs fois. » Tickets 401 (retirer une photo), 402 (partager), 403 (garder pour la mer), dans cet ordre : le retrait existe avant le partage.

## But
Une personne qui figure sur une photo la fait disparaître seule. Le skipper ouvre un voyage à ceux qui y étaient, par un lien qui ne sert à rien aux autres. Chacun peut emporter un voyage en mer, sans réseau. La croisière 2027 ne change pas.

## Ce qui change
Code neuf dans `_source/v3/` (recette seulement, éteint sans `V3`) ; aucun fichier de la vraie appli n'est touché : la forme du lien est couverte par le masque du journal qui existe déjà. Une seule règle Firestore à préciser, avant leur collage unique : annuler un retrait **ôte** `cacheePar` et `cacheeAt` (au lieu de les signer), pour que rien ne reste sur la photo redevenue visible. Avec elle : la base en mémoire et `voyages-emu.mjs`. Faite par le fil des bases, ou avec son accord.

| Fichier | Rôle |
|---|---|
| `voyage-retrait.js` | Retirer, annuler, écran des demandes du skipper, suivi en direct des photos. |
| `voyage-partage.js` | Écran « Partager » d'un voyage, écran « Par personne », lien direct, écran de refus, compte utilisé. |
| `voyage-garder.js` | Copie du téléphone : garder, reprendre, vérifier, effacer. |
| `voyage-regles.js` | Fonctions pures des trois tickets (adresse, lien, délai d'annulation, état d'une copie, décision après un refus). Testées par `unit.js`. |
| `voyage-lecture.js`, `voyages-liste.js`, `voyage-moteur.js`, `voyage-memoire.js` | Points d'entrée, boutons, mêmes refus en mémoire. |
| `fb/voyages.js`, `fb/entree.js` | Fonctions d'accès à ajouter (ci-dessous), d'accord avec le fil des bases. |

**Fonctions d'accès à ajouter**, mêmes contrats que les autres (serveur seulement, un essai, erreur réduite à un code), et leur double en mémoire (qui gagne aussi `designer`, `compte`, `surChangement`) :
- `cacher(v, id)` : pose `auteurs/<moi>` = `{a}` s'il manque, puis, dans un second envoi, `cachee`, `cacheePar`, `cacheeAt` (heure du serveur) et rien d'autre. Propriétaire : `cachee`, en ôtant nom et date.
- `annulerCacher(v, id)` : la même personne, dans les dix minutes ; le serveur juge.
- `decider(v, id, demande, "effacer" | "remettre")` : relit la photo **dans la transaction**, attend la fin de cette relecture, n'écrit rien (`code: "change"`) si la demande n'est plus celle montrée. Effacer : `retraits`, `photos`, `grandes` ensemble.
- `suivre(v, mien, {photos, acces, erreur})` : en direct, les photos (deux filtres pour un désigné) et, pour un désigné, son propre accès. Sert **à la place** de la lecture des photos, pour ne pas tout lire deux fois. Seules les réponses du serveur comptent. Rend de quoi arrêter.
- `etatFiche(v)` : `lue`, `refusee` ou une erreur, sans confondre refus et panne (`fiche()` rend `null` dans les deux premiers cas).
- `cachees(v)` : les photos cachées d'un voyage, pour son propriétaire.
- `tousAcces()` et `mesAcces()` : sortis de `acces()` et de `liste()`. `mesAcces()` **échoue** sans session ou sans adresse vérifiée ; une liste vide veut toujours dire « demandé, et répondu : aucun ».
- `ouvreVoyages(cfg, emu, nom)` exportée par `entree.js`, sans clé d'invitation ni compte anonyme ; `S.ouvrirVoyages` l'appelle, avec le même nom de connexion.

**Erreurs** : seul un vrai refus dit « refus ». Un délai dépassé pendant une écriture dit « On ne sait pas encore si c'est passé » avec « Vérifier » ; quota et panne inconnue ont leur phrase.

### 1. Retirer une photo
- Bouton « Retirer cette photo » dans la photo en grand, pour toute personne du voyage. Confirmation dans l'écran : elle disparaît pour tous ; « le skipper verra que la demande vient de toi » (pas pour le skipper lui-même) ; « les copies de sécurité la gardent encore un mois environ ».
- Sans réseau : « Il faut du réseau », rien n'est mis en attente. Délai dépassé : la photo est relue ; plus visible, on dit « elle n'est plus visible » et on propose « Annuler », sinon « Vérifier ».
- Après l'accord du serveur : vignette, grande image, couverture du voyage et de la liste partent de l'écran et de la mémoire, et de la copie du téléphone. Une ligne « Photo retirée · Annuler » reste dix minutes (un peu moins que la limite du serveur), tant que l'appli n'est pas fermée. Refusé : on relit la fiche avant de choisir entre « trop tard, demande au skipper » et « voyage en cours de remplacement ».
- Déjà retirée par quelqu'un d'autre : même disparition, sans « Annuler ».
- Les autres téléphones qui ont le voyage ouvert suivent les photos en direct : elle disparaît sans recharger, même affichée en grand. Au retour sur l'appli, ou après un remplacement du voyage, le suivi est relancé.
- Skipper : « Demandes de retrait » dans le voyage, et un repère sur la carte du voyage dans la liste. Une ligne par photo : vignette, qui, quand, « Effacer » ou « Remettre ». Si la demande a changé entre-temps, rien n'est écrit et la ligne est redessinée. « Qui » peut être inconnu (après une restauration) : « une personne du voyage ». « Effacer » demande confirmation ; la photo ne revient ni par une relance d'import, ni par une restauration. « Remettre » efface aussi le nom et la date.
- Chez le skipper aussi, une photo cachée quitte la couverture, le jour et la liste : elle n'est plus que dans « Demandes de retrait ». Couverture : première vedette visible, sinon un fond simple ; dans la liste, les vedettes suivantes sont essayées.

### 2. Partager
- Entrée « Partager » dans un voyage (skipper) ; entrée « Par personne » dans « Mes voyages » : une adresse, ses voyages à cocher. Les deux lisent et écrivent les mêmes fiches `acces`. Chaque case part seule, tout de suite ; en cas de raté, l'écran relit et montre ce qui est vrai.
- Adresse : minuscules, espaces ôtés, forme vérifiée avant l'envoi ; faute de frappe courante du domaine signalée (« gmial.com »). Une adresse déjà désignée n'est comptée qu'une fois.
- Avant le premier accès d'un voyage : rappel de prévenir les personnes visibles, enfants compris.
- L'écran dit : « seules les personnes désignées peuvent ouvrir », combien de photos seront vues, combien restent fermées, combien sont retirées (« 0 photo visible » est dit avant d'envoyer le lien) ; et si le voyage est en cours de remplacement, que personne ne le lit pour l'instant.
- Lien : `…/#voy?v=<identifiant du voyage>` (une empreinte, jamais envoyée au serveur du site ; sa seule connaissance ne donne aucun droit et rien ne compte sur son secret). Le téléphone propose de l'envoyer (partage du téléphone, sinon copie) avec une phrase sans titre, ni date, ni lieu : le message peut être transféré. L'appli n'envoie rien elle-même.
- À l'ouverture : la fin de l'adresse est lue, gardée jusqu'à l'ouverture du voyage (elle survit à la connexion Google et à un rechargement), puis ôtée de l'adresse. Elle n'est posée que sur la page de l'écran du lien, et le journal du téléphone la masque. Appli déjà ouverte : le lien ouvre le voyage sans recharger, après accord si un import tourne. En recette, 3.0 éteinte : le lien propose « Essayer la 3.0 et ouvrir ». Fonctionne sans invitation 2027 et sur le téléphone d'un visiteur ; ne donne aucun droit et n'inscrit personne.
- Refus : un seul écran, que le voyage existe ou non : « Ce voyage ne peut pas s'ouvrir avec ce compte », le compte utilisé (à donner au skipper), « Changer de compte ». Ni titre, ni nombre ; le titre de l'onglet ne change jamais.
- Pas de réseau, quota, panne : phrase à part, « Réessayer », jamais l'écran de refus.
- « Mes voyages » montre le compte connecté, « Changer de compte » et « Se déconnecter » à toute personne connectée.

### 3. Garder pour la mer
- « Garder sur ce téléphone » dans un voyage complet, pour toute personne du voyage. Avant : poids estimé (somme de `po`), place libre si le téléphone la donne. Pendant : « 7 photos sur 13 ». Après : « Complet », ou « 12 photos manquent · Reprendre ».
- Rangement : base IndexedDB à part (`voyages-gardes`, `voyages-gardes-rec` en recette), hors des copies `ion27-` que les mises à jour vident. Une clé par compte Google et par voyage. Contenu : ce que la personne a le droit de voir, passé par les mêmes filtres à l'écriture et à la relecture ; jamais les notes réservées au skipper, ni une adresse. Un numéro de format : copie d'une forme inconnue, on propose de la refaire.
- « Complet » se calcule sur les images vraiment présentes, jamais sur une marque.
- Reprise : seules les images absentes ou changées sont relues.
- Le dernier compte connecté est retenu avec les copies : hors ligne ou réseau muet, elles s'affichent sans attendre Firebase, jamais « Se connecter ». Seul l'identifiant est retenu, jamais l'adresse ; oublié à la déconnexion. Dès que Firebase répond « autre compte » ou « déconnecté », la copie ouverte se ferme sans être effacée ; un délai dépassé n'est pas une réponse. Les quatre secondes partent du toucher.
- « Mes voyages » reste sur l'accueil, sans invitation 2027 et chez un visiteur, tant qu'un compte ou une copie est retenu : la copie se retrouve par l'icône, hors ligne.
- Lecture : hors ligne, la copie tout de suite. En ligne, le serveur d'abord ; sans réponse au bout de quatre secondes, la copie, avec la ligne « copie du téléphone », et la vérification continue derrière ; un refus tardif ferme tout, photo en grand comprise.
- Une fois par ouverture de l'appli, à la première ouverture de « Mes voyages » avec réseau, puis quand on ouvre le voyage, les copies de ce compte sont vérifiées et mises à jour : une photo cachée, fermée ou effacée quitte la copie ; une nouvelle photo compte comme manquante.
- Effacement de la copie seulement si le serveur répond que l'accès n'existe plus : pour la copie d'une personne désignée, `etatFiche` dit « refusée » **et** `mesAcces()` répond sans ce voyage, avec le même compte avant et après ; pour la copie du propriétaire (la copie retient « à moi »), seulement une fiche lue et marquée `retire`, jamais une fiche absente ou refusée : sa copie peut être la dernière. Panne, réseau muet, délai, quota, session absente, règles absentes : rien ne bouge. Fiche refusée mais accès toujours là (voyage en cours de remplacement) : la copie reste ; avec réseau elle ne s'ouvre pas (« en cours de remplacement »), hors ligne elle s'ouvre.
- Téléphone plein : place vérifiée avant (marge gardée pour les mises à jour de l'appli) ; en cas de refus en route, les images de cet essai sont rendues, message clair, rien d'autre n'est touché.
- « Ne plus garder » rend la place. « Se déconnecter » efface, après accord, les copies de ce compte ; « Changer de compte » demande « Effacer ou garder les copies de ce compte ? ». Une seule fonction de sortie sert à tous les boutons, « Ne plus essayer la 3.0 » compris.
- L'écran dit : « Un téléphone jamais reconnecté garde sa copie. » Hors de l'appli installée, il dit aussi : « La copie sera lisible dans ce navigateur, pas depuis l'icône », et que le téléphone peut l'effacer après une longue absence.
- Lectures : une grande image en compte environ quatre (elle, la photo, la fiche, l'accès). 162 photos gardées par neuf personnes : environ 7 300 avec les listes, une seule fois, pour 50 000 par jour. Les images sont lues une à une, jamais toutes seules en arrière-plan.
- Retour arrière : une version sans la 3.0 ignore ces copies ; un nettoyage (`voyages-gardes`) est prévu pour une version de repli.
- Après une base perdue puis restaurée, les accès ne sont pas remis : les copies des personnes s'effacent, à garder de nouveau.
- La carte hors ligne est le dessin simple, déjà dans la page. Garder un voyage n'ajoute donc aucune carte détaillée : la carte gardée de la croisière 2027 n'est jamais touchée (essai).

## Choix pris sans attendre (faciles à changer, notés aux tickets)
- « Annuler » vit le temps de l'appli ouverte, pas après sa fermeture.
- Ouvrir ou fermer une photo se fera avec « choisir les photos » (ticket 404) : ici, on montre seulement les nombres.
- L'écran « qui peut lire » du menu du skipper (ticket 395) reste tel quel dans ce lot : il lit et écrit les mêmes fiches. Le réduire à la connexion est noté en ticket.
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
| Accès retiré puis remis | le voyage revient ; la copie est à refaire si l'appli a été ouverte entre les deux, sinon elle est restée |
| Compte changé dans un autre onglet pendant une copie | la copie s'arrête, rien n'est rangé sous le mauvais compte |
| Lien d'un voyage de la recette ouvert dans la vraie appli | même refus |
| Mise à jour de l'appli pendant une copie | la copie reprend |
| Navigateur sans rangement (navigation privée) | « Ce téléphone ne permet pas de garder un voyage » |

## Tests
- Unitaires : adresse, lien, délai d'annulation, état d'une copie, décision après chaque code d'erreur, une vedette retirée.
- Émulateur, vraies règles (`partager-emu.mjs`) : cacher, annuler, puis le skipper cache ; annuler en laissant son nom (refusé) ; fiche absente, propriétaire (copie gardée) ; effacer pendant qu'on annule ; cacher sans `auteurs`, cacher deux fois, remettre la photo d'une autre personne, annuler après dix minutes (refusés) ; accès retiré pendant la lecture ; adresse avec majuscules ; accès retiré puis remis ; restauration après un retrait ; suivi en direct à deux comptes.
- Écran (`voyages-e2e.js`) : parcours des trois tickets, skipper et désigné, sans réseau, réseau muet, téléphone plein, changement de compte, mise à jour de l'appli ; 320 × 568, couché, sombre. Base en mémoire enrichie de « ne répond jamais » et « écrit, puis ne répond pas ».
- Mise à jour de l'appli : deux constructions servies l'une après l'autre sur `localhost`, puis rechargement hors ligne. Téléphone plein : vrai quota imposé au navigateur, puis un vote et un rechargement de la croisière 2027.
- Sans invitation : page servie sans la clé d'essai de la recette, et téléphone d'un visiteur.
- L'identifiant du voyage n'est nulle part dans le stockage du téléphone après une ouverture par lien, ni après un refus.
- Deux téléphones, vraie page et fausse base (`emu-e2e.js`) : l'un cache, l'autre ne la voit plus sans recharger ; lien transféré à une personne non désignée.
- Mêmes scénarios de droits sur la base en mémoire et sur l'émulateur.

## À la main, par François
Lien reçu dans une messagerie, connexion Google et copie sur iPhone (navigateur, puis icône), mode avion après une nuit, deux vrais téléphones. Les photos s'ouvrent avec le ticket 404 : pas de validation des tickets 401 à 403 avant lui, sauf sur un voyage inventé aux photos déjà ouvertes.

## Bilan (après le push)
Fait, relu deux fois, essayé sur la recette construite et sur la fausse base ; pas encore publié. Écarts avec le plan : aucun fichier commun touché (la forme du lien l'évite) ; la copie s'arrête quand on quitte le voyage ; l'écran « qui peut lire » n'est pas encore réduit. Ce que les relectures ont appris : tout accord en attente appartient à l'écran où il est demandé, et une relecture de fond ne vide jamais ce qui est à l'écran ; les deux ont maintenant leur essai.

En production le 27/12 avec la 3.0.8 (étiquette `prod/20261227-173605-v3.0.8`).
