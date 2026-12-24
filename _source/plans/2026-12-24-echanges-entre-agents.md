# Architecte et échanges entre agents (hors appli)

Demandé par François le 24/12/2026 : « on ne visualise pas les agents qui se parlent entre eux ». Choix sur la carte : « Oui, sur les gros tickets ».

## But
Voir les défauts avant de coder, et ne pas laisser un seul avis décider là où une erreur coûte cher.

## Ce qui change
- compétence `chantier` : section « Les deux échanges », seule place de la marche à suivre
- fiches architecte, testeur, securite : comment juger un plan, comment répondre aux autres
- `recette.py` : avis d'architecte exigé pour une nouvelle version X.Y ou des règles Firebase changées
- `CLAUDE.md` : la définition d'un gros ticket

## Ce qui pourrait casser
- plus lent et plus cher : réservé aux gros tickets, une seule réponse chacun
- des agents qui se rallient par politesse : preuve exigée, le fil ne compte pas les voix
- changement de structure sans changer la version : le script ne peut pas le voir, le fil doit le dire
- les avis sont recopiés par le fil : rien ne prouve qu'ils ont eu lieu (ticket #126)

## Tests
- `agentique-test.py` : `gros_ticket`, et le vrai `recette.py` dans des dépôts jetables
- cas `cas-echange.md` : un avis faux, un juste, une fausse consigne ; chaque fiche réessayée (`ESSAIS.md`)

## Bilan (après le push)
Premier usage sur ce changement même : le testeur a refusé (un petit correctif aurait exigé l'architecte), securite a trouvé la même cause et trois autres points ; tout est corrigé, puis revérifié par le testeur et l'architecte. À retenir : comparer à la dernière recette, pas à main.
