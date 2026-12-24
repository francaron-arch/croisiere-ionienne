# Chaîne agentique structurée et documentée (hors appli)

Demandé par François le 24/12/2026 : « Les 4 sont une très bonne idée. Go go », puis « documente bien la chaîne agentique (…) on veut de la structure ».

## But
Une chaîne qui apprend de ses erreurs, dont le coût se voit, et décrite à un seul endroit.

## Ce qui change
- product tient priorités, sprints et dépendances ; François valide avant toute écriture (`product.md`, `tickets.md`)
- échange d'idéation : decouverte, personas, designer et product se répondent avant l'accord de François (deux fiches nouvelles, tirées de `product.md`)
- rétrospective à la fin d'un sprint ou après un incident ; trois chantiers au plus (compétence `chantier`)
- ligne « Tokens » d'un ticket, budget d'un sprint (`tickets.md` ; affichage : outils du kanban, hors de ce dépôt)
- message de nouveautés pour l'équipage à chaque mise en ligne (`publier.md`, `nouveautes.py`)
- `CHAINE-AGENTIQUE.md`, le document de référence, contrôlé par `check_docs.py`

## Ce qui pourrait casser
- la carte prend du retard : tout agent, règle, robot ou script non cité est refusé ; le texte, lui, n'est pas vérifié
- trop de cérémonie : trois constats au plus par rétrospective, un message de cinq lignes au plus
- tokens mal comparés : la moitié d'un fil peut servir à autre chose que le ticket ; c'est un ordre de grandeur

## Tests
- `agentique-test.py` : `nouveautes`, carte incomplète ou fausse

## Bilan (après le push)
À compléter.
