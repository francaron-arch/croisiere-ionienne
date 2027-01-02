# La documentation : quoi lire, où

État au 02/01/2027. En service chez l'équipage : **v4.4.14**.

L'appli, qui s'appelle **Kairos** depuis la 3.4.0, prépare et accompagne une croisière en catamaran à Lefkada, du 21 au 28 août 2027, à 9 adultes. On y entre avec le lien du skipper puis un compte Google ; elle s'installe sur le téléphone et marche en mer sans réseau. Une démo avec deux voyages inventés, à montrer à des curieux, a sa propre adresse (celle de l'appli suivie de `demo/`).

Dans tous les documents, **🧪** veut dire « dans la recette, pas encore chez l'équipage ».

## Comprendre l'appli

| Tu veux savoir… | Lire |
|---|---|
| pour qui, pourquoi, ce qui est dedans ou dehors | [Produit](produit.md) |
| à quoi ressemblent les écrans et comment on s'y déplace | [Design](design.md) |
| qui fait quoi, avec quels droits | [Architecture fonctionnelle](architecture-fonctionnelle.md) |
| quelles briques parlent à quelles briques | [Architecture solution](architecture-solution.md) |
| avec quoi c'est fait et où c'est hébergé | [Architecture technique](architecture-technique.md) |
| la règle exacte d'une fonction | [SPECS.md](../SPECS.md) |
| les huit schémas | [ARCHITECTURE.md](../ARCHITECTURE.md) |
| ce qui a changé à chaque version | [CHANGELOG.md](../CHANGELOG.md) |

## Comprendre le travail

| Tu veux savoir… | Lire |
|---|---|
| lire le tableau de suivi et ses boutons | [Kanban](kanban.md) |
| qui code, qui relit, quels verrous | [Chaîne agentique](../CHAINE-AGENTIQUE.md) |
| les règles de travail | [CLAUDE.md](../CLAUDE.md) |
| ce qui est vérifié automatiquement | [Catalogue de tests](../_source/tests/TESTS.md) |

## Qui tient quoi

Chaque sujet a une seule place : un document renvoie à un autre, il ne le recopie pas. Les documents de ce dossier sont tenus par l'agent « documentation » (un assistant Claude spécialisé) après chaque mise en production, ou quand la chaîne ou le kanban change. En cas d'écart avec le code, c'est le code qui dit vrai.

Ce dépôt est **public** : la documentation ne contient ni clé, ni code, ni prénom d'équipier, ni e-mail.
