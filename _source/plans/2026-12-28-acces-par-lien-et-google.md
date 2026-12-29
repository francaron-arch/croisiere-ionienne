# Accès par lien et compte Google (version à fixer)

Demandé par François le 28/12/2026 : « l'envoi d'un lien d'une croisière suffit pour avoir accès à un voyage sous réserve uniquement de se connecter avec son compte Google ». Liés : suivi #483, #534.

**État : plan accepté le 28/12, code en cours. Suivi #535.**

## But
Un équipier reçoit un lien, comprend l'appli, se connecte avec Google et entre. Sans connexion, il voit la démo.

## Décidé
- Première ouverture en pleine page, tout de suite : 1. l'appli (avant, à bord, après), sans nommer de voyage ni le bateau ; 2. ce qu'on peut faire ; 3. pourquoi Google, puis « Continuer avec Google » ou « Voir la démo ». Ensuite le prénom, prérempli.
- Voyage à venir : un seul lien, celui de l'équipage. Lien + Google suffisent, statut **équipier**, sans validation (confirmé le 28/12).
- Suite, hors de ce chantier : un lien « visiteur » (lecture seule), plus tard. D'ici là, les proches ont la démo.
- Voyage passé : François valide chaque nouvelle personne.
- #534 part avec : le code d'erreur d'une connexion Google ratée va au journal, sur tous les chemins.

## Ouvert
- Rien. L'ancien lien visiteur (`#v=`) n'est pas touché dans ce chantier.

## Ce qui change
- Écrans : première ouverture, bandeau « Me connecter » de la démo, avertissement dans Facebook, Instagram ou Line, demande en attente, refus, « Qui a accès » (retirer, couper le lien).
- Données : tout à part, sous `portes/<clé>` (état, code du lien, membres, bannis), que les règles d'avant refusent. Aucun bouton (François, 28/12) : l'appli du skipper allume l'entrée Google à sa première ouverture. Le code du lien n'est lisible que du skipper et des membres ; sans code enregistré, personne ne s'inscrit.
- Voyages passés : une demande sous le voyage, que seul son propriétaire liste.
- Règles à coller par François. La vraie appli d'aujourd'hui marche tant que l'entrée n'est pas allumée.
- Sauvegarde : ni membres, ni bannis, ni code, ni demandes, ni état de la porte (changé au code : la porte se rallume à la visite du skipper).
- Reprise : les équipiers déjà entrés se connectent une fois et gardent prénom, votes et ajouts. Ordre : règles collées (sans effet), mise en production, ouverture par le skipper. L'équipage est prévenu avant d'ouvrir l'appli avec du réseau.
- Retour arrière : entrée remise à « off » dans la base d'abord, ensuite l'appli d'avant, les règles en dernier.

## Ce qui pourrait casser
- Lien transféré : la personne écrit jusqu'à son retrait (accepté par François). « Retirer » propose de couper le lien.
- Téléphone pas à jour au moment de l'allumage : ce qu'il n'avait pas envoyé est perdu ; l'écran le dit.
- Hors ligne : la copie du téléphone reste lisible ; seul un refus du serveur ferme.
- iPhone : Safari et l'appli installée se connectent chacun une fois ; connexion à essayer sur un vrai téléphone avant la mise en production.
- Personne sans compte Google : reste dans la démo. Entrée allumée puis éteinte : les retirés peuvent revenir, l'écran le dit.

## Tests
- Règles (émulateur) : sans Google, rien ; ancien lien coupé, pas d'inscription ; retiré, plus rien ; vraie appli d'avant, chaque état ; restauration.
- Bout en bout : les trois pages, la démo, le prénom, « Qui a accès », le code d'erreur au journal.
- À la main : iPhone, depuis Safari, l'appli installée et une messagerie.

## Bilan (après le push)
