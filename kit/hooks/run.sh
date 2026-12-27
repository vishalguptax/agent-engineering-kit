#!/bin/sh
# DayOneKit — runs a hook script with Node, or with the DayOneKit program on a computer without Node.
# Usage: sh .agent-kit/run.sh format.mjs|sense.mjs|stop-gate.mjs --from <tool>   (the tool's hook JSON arrives on stdin)
# With neither, it says so and exits 0: a hook must never block the agent.
script="$(dirname "$0")/$1"
shift
if command -v node >/dev/null 2>&1; then exec node "$script" "$@"; fi
for program in "${DAYONEKIT_HOME:-$HOME/.dayonekit}/bin/dayonekit" "${DAYONEKIT_HOME:-$HOME/.dayonekit}/bin/dayonekit.exe"; do
  if [ -x "$program" ]; then
    # The program runs the script as Node would. The flags keep it from loading the project's .env and bunfig.toml.
    BUN_BE_BUN=1 exec "$program" --config=/dev/null --no-env-file "$script" "$@"
  fi
done
echo "DayOneKit: $(basename "$script") didn't run, because this computer has neither Node.js nor the DayOneKit program." >&2
exit 0
