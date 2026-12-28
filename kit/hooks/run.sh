#!/bin/sh
# DayOneKit — runs a hook script with Node, or with the DayOneKit program on a computer without Node.
# Usage: sh .dayonekit/run.sh format.mjs|sense.mjs|stop-gate.mjs|notify.mjs --from <tool>   (the tool's hook JSON arrives on stdin)
# With neither, it says so and exits 0: a hook must never block the agent.
name=$1
script="$(dirname "$0")/$1"
shift
if command -v node >/dev/null 2>&1; then exec node "$script" "$@"; fi
for program in "${DAYONEKIT_HOME:-$HOME/.dayonekit}/bin/dayonekit" "${DAYONEKIT_HOME:-$HOME/.dayonekit}/bin/dayonekit.exe"; do
  if [ -x "$program" ]; then
    # The program runs the script as Node would. The flags keep it from loading the project's
    # bunfig.toml, .env and tsconfig.json, which could run the project's code.
    BUN_BE_BUN=1 exec "$program" --config=/dev/null --no-env-file --tsconfig-override=/dev/null "$script" "$@"
  fi
done
echo "DayOneKit: $name didn't run, because this computer has neither Node.js nor the DayOneKit program." >&2
# Claude Code shows this to the user. Cursor and Devin also run Claude's hooks, but have their own entry.
if [ "$name $*" = "stop-gate.mjs --from claude" ] && [ -z "${CURSOR_VERSION:-}${DEVIN_PROJECT_DIR:-}" ]; then
  echo '{"systemMessage":"DayOneKit stop-gate: the checks cannot run on this computer when Claude stops, because it has neither Node.js nor the DayOneKit program. The work is NOT verified by the gate."}'
fi
exit 0
