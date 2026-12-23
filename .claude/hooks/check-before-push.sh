#!/bin/sh
# Hook Claude Code (PreToolUse, Bash) : bloque un `git push` si la doc ou la version ne suivent pas le code.
cmd=$(python3 -c 'import json,sys;print(json.load(sys.stdin).get("tool_input",{}).get("command",""))' 2>/dev/null)
case "$cmd" in *"git "*push*) ;; *) exit 0 ;; esac
root=$(cd "$(dirname "$0")/../.." && pwd)
out=$(python3 "$root/_source/scripts/check_docs.py" --push 2>&1) && exit 0
echo "$out
Avant de pousser : relire CLAUDE.md et _source/tests/TESTS.md, les mettre à jour, relancer les tests." >&2
exit 2
