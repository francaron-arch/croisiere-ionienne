# Installer l'appli et joindre le journal aux soucis (v3.1.0)

Demandé par François le 27/12/2026 : pousser à installer l'appli dès l'accueil, et « quand quelqu'un remonte un bug envoyer les 10dernieres min de log de la personne concernée ».

## But
Que l'équipage installe l'appli, et qu'un souci signalé arrive avec de quoi comprendre ce qui s'est passé.

## Ce qui change
- Accueil et première ouverture : bouton d'installation, pages à glisser (#506).
- Retours : champ facultatif « log » (journal des 10 dernières minutes, lignes écrites par l'appli seule), montré avant l'envoi ; la collecte le recopie dans le ticket privé (#507). Règles de la base inchangées.

## Ce qui pourrait casser
- Accueil sur petit écran, essais de la première ouverture ; vieux messages gardés sans journal (ils partent sans).

## Tests
- U507, E507, essai du robot dans agentique-test.py ; essais de l'installation au catalogue.

## Bilan (après le push)
En service le 27/12/2026 (3.1.0). Aucun défaut constaté à la mise en production ; l'arrivée du journal dans un vrai ticket reste à voir au premier souci signalé.
