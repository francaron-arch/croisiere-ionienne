# Connexion Google pour le skipper (v1.15.0)

Demandé par François le 23/12/2026 : « Et franchement... Un code dans un lien.... », puis « On fait ça, avec un sso google ».

**Statut : plan à valider par François. Passera par la recette et attendra son feu vert avant la production.**

## But

Le mode skipper (modifier le programme, les journées, les annonces, publier la vitrine) ne dépend plus d'un code caché dans un lien, mais du compte Google de François. Si un lien fuite, personne ne peut plus devenir skipper. Rien ne change pour les mousses : ils gardent leur lien d'invitation, sans compte.

## Ce qui change

- **Dans l'appli** : un bouton « Se connecter avec Google (skipper) » dans l'onglet Équipage. Sur Android, appli installée comprise, il ouvre le choix de compte Google habituel (fenêtre Google, pas de mot de passe à créer). Une fois connecté, le téléphone reste skipper, **y compris hors ligne en mer** : Firebase garde la session sur l'appareil et la renouvelle tout seul dès qu'il retrouve du réseau. Il n'y a pas à se reconnecter.
- **Qui est skipper** : la première connexion Google de François enregistre son compte comme propriétaire du voyage (document `trips/<clé>/meta/owner`, avec l'identifiant interne de son compte Google). Ce document ne peut plus être modifié ensuite. Les règles Firestore n'accordent les droits skipper qu'à ce compte, sur n'importe lequel de ses appareils.
- **Pas d'adresse e-mail dans le dépôt** : les règles et le code ne contiennent ni son adresse ni son nom. Seul l'identifiant interne de Firebase (une suite de caractères sans signification) est stocké, dans Firestore et pas dans GitHub.
- **Bascule sans risque d'être bloqué dehors** :
  1. on publie la nouvelle version (recette, puis production) ; l'ancien mode skipper marche encore ;
  2. François se connecte avec Google sur son téléphone, qui est déjà skipper : l'appli utilise le code skipper qu'elle a gardé en mémoire pour enregistrer son compte comme propriétaire. Il n'a aucun code à retrouver ;
  3. ensuite seulement, il colle les nouvelles règles. À partir de là, le code skipper ne sert plus à rien : le propriétaire est déjà enregistré et ne peut pas être remplacé. Les anciens appareils « skipper par code » redeviennent de simples équipiers.
  Si les règles sont collées trop tôt, rien n'est perdu : l'enregistrement du propriétaire reste possible tant qu'il n'existe pas.
- **Lien visiteur** : sa publication passe aussi par le compte Google du skipper (règles `pub` adaptées).
- **Recette** : même fonctionnement, avec son propre propriétaire (une connexion Google à faire une fois en recette).

## La sauvegarde

- La copie hebdomadaire n'a besoin que de la clé du voyage (`TRIP_KEY`), en lecture. **Le code skipper (`SK_CODE`) n'est plus nécessaire : ne pas le saisir.** Une seule saisie pour François, maintenant.
- Restaurer l'équipage, les idées, la caisse, les résas, l'avitaillement et les votes marche avec la clé seule.
- Restaurer le programme, les journées ou les annonces (que seul le skipper modifie, donc rarement abîmés) demandera, le jour où ce sera utile, une clé de service Firebase à ajouter dans le dépôt privé. Claude guidera François ce jour-là ; rien à préparer maintenant.

## Ce que François devra faire dans Firebase (environ 2 minutes)

1. *Authentication › Sign-in method › Ajouter un fournisseur › Google › Activer*, choisir son adresse comme adresse d'assistance, *Enregistrer*.
2. *Authentication › Settings › Domaines autorisés* : vérifier que `francaron-arch.github.io` est dans la liste, sinon l'ajouter.
3. Après son feu vert en recette et la connexion Google sur son téléphone : coller les nouvelles règles (*Firestore Database › Règles › Publier*). Claude enverra le texte complet.

## Ce qui pourrait casser

- Connexion dans l'appli installée sur Android : la fenêtre Google peut être bloquée dans certains modes. On utilise la fenêtre surgissante, recommandée quand l'appli n'est pas sur le domaine de Firebase, et un message clair s'affiche en cas de refus. À essayer en recette sur son téléphone.
- Changement de téléphone : il suffit de se reconnecter avec Google.
- Perte du compte Google : le propriétaire ne pourrait plus être changé depuis l'appli. Il faudrait le changer à la main dans la console Firebase (Claude guiderait).
- Les équipiers et le lien visiteur ne doivent rien voir changer : tests de bout en bout dédiés.

## Tests

- Unitaires : décision « est skipper » (propriétaire, ancien mode avant les nouvelles règles, simple équipier).
- Émulateur Firestore avec les nouvelles règles : un compte anonyme avec le code ne devient plus skipper si un propriétaire existe ; le propriétaire peut écrire `prog`, `days` et `news` ; personne ne peut remplacer le propriétaire ; un équipier ne peut pas écrire `news` ; la vitrine n'est publiable que par le propriétaire.
- Bout en bout (mode démo) : bouton de connexion visible seulement à qui a le lien d'invitation, état « skipper » affiché après connexion.
- En recette, sur le téléphone de François : connexion depuis l'appli installée, puis passage en mode avion pour vérifier qu'il reste skipper.

## Bilan (après le push)

À compléter.
