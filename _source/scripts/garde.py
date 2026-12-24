#!/usr/bin/env python3
"""Pose le garde-fou des envois (.githooks/pre-push) dans ce dépôt et dans la recette clonée à côté.
Lancé tout seul par build_repo.py et check_docs.py ; à la main au début d'un fil :
  python3 _source/scripts/garde.py"""
import os, shutil, subprocess

R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def pose(racine=R):
    if os.environ.get('GITHUB_ACTIONS'):  # le robot, lui, fait son travail sans lui
        return []
    # un dossier .git, pas un fichier : une copie de travail temporaire (recette.py) partage les réglages
    # du vrai dépôt et les ferait pointer vers un dossier bientôt effacé
    if not os.path.isdir(os.path.join(racine, '.git')):
        return []
    faits = []
    for d in (racine, os.path.join(os.path.dirname(racine), 'croisiere-ionienne-recette')):
        if os.path.isdir(os.path.join(d, '.git')):
            # copie dans .git : un dossier suivi disparaîtrait en ouvrant une branche ancienne, et git ne dirait rien
            garde = os.path.join(d, '.git', 'garde')
            os.makedirs(garde, exist_ok=True)
            shutil.copy(os.path.join(R, '.githooks', 'pre-push'), garde)
            with open(os.path.join(garde, 'racine'), 'w', encoding='utf-8') as f:
                f.write(racine)
            r = subprocess.run(['git', '-C', d, 'config', 'core.hooksPath', garde], capture_output=True)
            if not r.returncode:
                faits.append(d)
    return faits


if __name__ == '__main__':
    print('Garde-fou posé :', ', '.join(pose()) or 'nulle part')
