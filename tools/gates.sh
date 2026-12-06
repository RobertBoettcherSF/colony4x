#!/bin/sh
# Resumable gates for any project repo (D-030). Copy it into the project as tools/gates.sh.
# Run detached, so an executor cutoff (about 50 minutes) cannot kill it:
#   setsid nohup sh tools/gates.sh [gate ...] >/dev/null 2>&1 &
# Gates are listed in tools/gates.list, one per line: "name<TAB>command" (run from the repo root;
# blank lines and lines starting with # are ignored). With no arguments every gate runs in file order.
# Logs: $GATE_ROOT/<repo>/<short HEAD>/<gate>.log. Success writes <gate>.pass holding the full HEAD
# hash; a gate whose .pass holds the current HEAD is skipped, so a re-run resumes where it stopped.
# A failed gate writes <gate>.fail. Gates may write detail files to $GATE_DIR/out/.
# GATE_ROOT defaults to ~/.local/state/gates, outside the repo. Tracked files must be unchanged
# (commit first); untracked and ignored files, such as build output, are fine.
# Exit status: 0 when every requested gate passed or was skipped, 1 when one failed, 2 on bad usage.
set -u
REPO=$(git rev-parse --show-toplevel 2>/dev/null) || { echo "not in a git repo" >&2; exit 2; }
NAME=$(basename "$REPO")
H=$(git -C "$REPO" rev-parse HEAD)
ROOT=${GATE_ROOT:-${XDG_STATE_HOME:-$HOME/.local/state}/gates}
mkdir -p "$ROOT" || exit 2
case "$(cd "$ROOT" && pwd)/" in
  "$REPO"/*) echo "GATE_ROOT $ROOT is inside the repo; use a folder outside it" >&2; exit 2 ;;
esac
D=$ROOT/$NAME/$(echo "$H" | cut -c1-7)
LIST=$REPO/tools/gates.list
[ -f "$LIST" ] || { echo "missing $LIST (see tools/gates.list.example)" >&2; exit 2; }
[ -z "$(git -C "$REPO" status --porcelain --untracked-files=no)" ] || { echo "tracked files changed, commit first" >&2; exit 2; }
mkdir -p "$D/out"
export GATE_DIR="$D"
list() { grep -v '^[[:space:]]*\(#\|$\)' "$LIST"; }
if [ $# -gt 0 ]; then WANT="$*"; else WANT=$(list | cut -f1 | tr '\n' ' '); fi
bad=0
for g in $WANT; do
  c=$(list | awk -F'\t' -v g="$g" '$1==g {print $2; exit}')
  [ -n "$c" ] || { echo "unknown gate $g" >&2; bad=2; continue; }
  if [ "$(cat "$D/$g.pass" 2>/dev/null)" = "$H" ]; then echo "skip $g (pass for $H)"; continue; fi
  rm -f "$D/$g.pass" "$D/$g.fail"
  echo "start $g $(date) head $H" > "$D/$g.log"
  if (cd "$REPO" && sh -c "$c") >> "$D/$g.log" 2>&1; then
    echo "$H" > "$D/$g.pass"; echo "pass $g"
  else
    touch "$D/$g.fail"; echo "FAIL $g (log: $D/$g.log)"; tail -20 "$D/$g.log"
    [ "$bad" = 2 ] || bad=1
  fi
  echo "end $(date)" >> "$D/$g.log"
done
echo "gates finished $(date) in $D"
exit "$bad"
