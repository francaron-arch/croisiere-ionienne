# Importer un voyage à venir (v3.12.0)

Demandé par François le 29/12/2026 : importer un voyage à venir avec son programme.

## But
Un fichier `.voyage` qui finit aujourd'hui ou plus tard crée un voyage « À venir », avec ses escales et ses nuits, modifiable et avec la météo. Un fichier passé entre comme avant, en souvenir.

## Ce qui change
- `v3/voyage-avenir.js` (nouveau) : fonction pure qui transforme un fichier déjà filtré (`voyFiltrer`) en contenu de voyage à venir (`cvNeuf` le vérifie), et l'aperçu à confirmer.
- Aperçu avant de créer : dates, jours, escales, port, départ, retour, heure sur place (modifiable), ce qui n'entre pas.
- Lieu « mouillage » : nuit s'il y a une étape de nuit, sinon bain. « port » : port. « ville » ou « site » : visite rattachée à l'escale la plus proche. Le premier port ou mouillage est la base.
- Refus, sans rien créer : un seul jour, plus de 40 jours, plus de 80 escales ou 80 visites, plus de 12 escales un même jour, pas d'escale avec position.
- Création : le même chemin que « Préparer un nouveau voyage » (`S.creerVoyage`) ; le brouillon du téléphone garde le contenu converti, pour reprendre après une coupure sans créer un voyage vide.
- Second voyage seulement : un trajet qui sort du cadre des côtes connues n'est pas tracé ni compté, « trajet non calculé » s'affiche.
- Pas de changement de règles Firebase.

## Ce qui pourrait casser
- L'import d'un voyage passé ; la création d'un voyage vide ; les trajets de l'Ionienne ; le hors ligne.
- Cas tordus : création coupée puis reprise, même fichier importé deux fois, équipier ou visiteur, un second voyage déjà ouvert.

## Limites assumées
Le dernier jour ne trace pas de route, les photos, vols et météo du fichier ne sont pas repris, pas de mise à jour ni de suppression.

## Tests
- `unit.js` : conversion et refus.
- `second-e2e.js` : import, création coupée puis reprise, fichier passé inchangé.

## Bilan (après le push)
