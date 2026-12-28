# Accès par lien et compte Google (version à fixer)

Demandé par François le 28/12/2026 : « l'envoi d'un lien d'une croisière suffit pour avoir accès à un voyage sous réserve uniquement de se connecter avec son compte Google ». Liés : suivi #483, #534.

**État : plan, rien de codé. Attend le « lance » de François.** Gros ticket (droits) : architecte, testeur et securite échangent sur ce plan avant le code.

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
- Écrans : première ouverture, bandeau « Me connecter » de la démo, avertissement dans une messagerie, demande en attente, refus, « Qui a accès » (Retirer, Couper ce lien).
- Données et règles : la clé du lien ne doit plus suffire à lire ni écrire sous `trips/<clé>` ; il faut un compte Google inscrit. Liste des membres, inscription possible seulement avec un lien en cours, retrait qui empêche de revenir par le même lien, demandes pour les voyages passés. Règles à coller par François.
- Reprise : les équipiers déjà entrés se connectent une fois et gardent prénom, votes et ajouts. Retour arrière : règles d'avant, tant que la contrainte des voyages en historique le permet (`firebase.md`).

## Ce qui pourrait casser
- Lien transféré : la personne écrit jusqu'à son retrait (risque accepté par François). « Couper ce lien » et « Retirer » sont donc dans la même version.
- Hors ligne : une fois connecté, tout reste lisible sans réseau ; la première connexion demande du réseau.
- iPhone : Safari et l'appli installée ne partagent pas la connexion ; on se connecte une fois dans chacun.
- Personne sans compte Google : reste dans la démo.
- Cas tordus : retiré puis réinvité ; deux comptes Google sur un téléphone ; lien coupé pendant une première ouverture ; skipper sans réseau qui accepte une demande.

## Tests
- Règles (émulateur) : sans Google, rien ; lien coupé, pas d'inscription ; retiré, plus rien ; voyage passé sans accord, rien.
- Bout en bout : les trois pages, la démo, le prénom, le code d'erreur au journal.
- À la main : iPhone, depuis Safari, l'appli installée et une messagerie.

## Bilan (après le push)
