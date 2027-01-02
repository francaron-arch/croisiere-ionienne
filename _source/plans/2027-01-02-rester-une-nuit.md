# Rester une nuit de plus (#696)

Demandé par François le 02/01/2027 : « permettre sur une étape de changer de jour dans le cas où on resterait plus longtemps ».
## But
À bord, le skipper reste une nuit de plus : la journée qui suit est remplacée en un geste, visible de tous, annulable.
## Critères
Ceux de la fiche de besoin (ticket). Choix : le lendemain saute ; « Revenir comme avant » gardé et partagé ; appli relancée sans réseau : refus expliqué.
## Ce qui change
- Une seule écriture sur `days/{jour remplacé}` : titre « On reste à X », horaires vides, X et les activités gardées, et un champ nouveau `reste` (lieu, date du geste, état d'avant, signature). Aucune règle Firebase nouvelle. `reste` filtré par `core.js`, absent de la vitrine et du lien des proches.
- X est la nuit de la veille, sur deux jours : ni « retenir une nuit », ni « Remettre », ni la liste « Jour » de sa fiche ne la retirent de la veille ou ne la changent en pause bain.
- Escales sautées : dans « Écartés » (calculé).
- « Revenir comme avant » : réseau et programme à jour exigés ; refusé avec la raison si une escale sautée a été replacée ailleurs (aussi depuis l'historique), ou si le lendemain est lui aussi « On reste » (revenir d'abord sur lui). Écriture qui remplace le document.
- Nuit de la veille changée ensuite : alerte sur la journée, rien d'automatique. Lendemain : « Horaires à revoir » jusqu'à ce qu'on le réenregistre.
- Option longue : retirée pour tout le monde quand elle croise un « On reste ».
- Jour sans trajet : carte cadrée sur la nuit, sans « à quai » au mouillage (#698). Premier et dernier jour inchangés.
- Refus : premier jour, jour du retour et après, programme non synchronisé. Programme changé entre l'aperçu et la validation : l'aperçu se refait.
- Bouton sur la carte (et la liste) de la journée remplacée, skipper seul.
## Ce qui pourrait casser
Même lieu sur deux jours ; vieux téléphones ; les deux annulations à la suite ; export et conversion de voyage.
## Tests
Unitaires (core.js), bout en bout (aperçu, validation, retour, refus, deux nuits de suite puis deux retours, option longue, équipier, visiteur, petit écran).

