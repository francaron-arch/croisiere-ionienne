#!/bin/sh
# Hook Claude Code (PreToolUse, Bash), avant tout `git push` :
# - interdit de pousser directement sur main : la production passe par la branche « livraison »
#   (tests puis mise en ligne par GitHub Actions), les essais par la branche « recette » ;
# - pour livraison, bloque si la doc ou la version ne suivent pas le code (check_docs.py).
cmd=$(python3 -c 'import json,sys;print(json.load(sys.stdin).get("tool_input",{}).get("command",""))' 2>/dev/null)
case "$cmd" in *"git "*push*) ;; *) exit 0 ;; esac
case "$cmd" in
  *:main*|*" main"|*" main "*|*" main;"*|*" main&"*)
    echo "Push direct sur main interdit. Production : git push origin HEAD:livraison (GitHub publie si les tests passent). Essai : git push -f origin HEAD:recette." >&2
    exit 2 ;;
esac
# la recette passe par recette.py (contrôles et relectures obligatoires) ; RECETTE_HORS_APPLI=1 : page des règles
case "$cmd" in
  *RECETTE_HORS_APPLI=1*) ;;
  *) if printf '%s' "$cmd" | grep -Eq 'git[^;&|]* push[^;&|]*([ :]recette)([^-_/.a-zA-Z0-9]|$)' \
       || { printf '%s' "$cmd" | grep -q 'croisiere-ionienne-recette' && printf '%s' "$cmd" | grep -Eq 'git[^;&|]* push'; }; then
       echo "Envoi manuel vers la recette interdit : python3 _source/scripts/recette.py --testeur \"OK : …\" --securite \"OK : …\"." >&2
       exit 2
     fi ;;
esac
root=$(cd "$(dirname "$0")/../.." && pwd)
# tout envoi : un secret parti dans un dépôt public est déjà exposé
if [ -f "$root/_source/scripts/controles.py" ]; then
  out=$(python3 "$root/_source/scripts/controles.py" --secrets --base HEAD 2>&1) || { echo "$out" >&2; exit 2; }
fi
case "$cmd" in *recette*) exit 0 ;; esac
out=$(python3 "$root/_source/scripts/check_docs.py" --push 2>&1) && exit 0
echo "$out
Avant de pousser : relire CLAUDE.md et _source/tests/TESTS.md, les mettre à jour, relancer les tests." >&2
exit 2
