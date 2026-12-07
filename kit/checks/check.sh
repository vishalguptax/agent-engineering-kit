#!/bin/sh
# Agent Engineering Kit — project checks, for any AI tool (and humans).
# Runs the commands in .agent-kit/checks.conf, refuses changes to files listed in .agent-kit/protected, and runs
# .agent-kit/anti-cheat.sh when it is installed.
#
#   sh .agent-kit/check.sh                    check all uncommitted changes (the verify skill and the stop-gate run this)
#   sh .agent-kit/check.sh --staged           check what is about to be committed (the pre-commit hook runs this)
#   sh .agent-kit/check.sh --fast [file ...]  run only the [fast] checks, on these files (paths from the project root)
#
# checks.conf has two tiers: [fast] (lint, type-check: seconds) and [gate] (tests, build). Lines before any section
# header are [gate], so a file without headers runs as it always has. A full run does [fast], then [gate].
# In a command, {files} becomes the files given to --fast, or "." (the whole project) when there are none; each
# file is passed as its own argument, so quoting it ("{files}") or not makes no difference.
#
# Exits 0 when everything passes, 1 otherwise, 2 on bad arguments. A failure prints its command and output; success
# is one line, so a passing run costs an agent almost no context.
set -u

# Options are taken out of the arguments; the files stay in "$@" and reach each command as its own arguments,
# never as command text, so a file name can't run commands.
staged=0
fast=0
count=$#
while [ "$count" -gt 0 ]; do
  arg=$1
  shift
  count=$((count - 1))
  case "$arg" in
    --staged) staged=1 ;;
    --fast) fast=1 ;;
    -*)
      echo "check.sh: unknown option $arg"
      exit 2
      ;;
    *) set -- "$@" "$arg" ;;
  esac
done
if [ "$#" -gt 0 ] && [ "$fast" -eq 0 ]; then
  echo "check.sh: file arguments need --fast"
  exit 2
fi

root=$(git rev-parse --show-toplevel 2>/dev/null) || root=$(pwd)
cd "$root" || exit 1
failed=0
passed=""
tmp=$(mktemp -d) || exit 1
trap 'rm -rf "$tmp"' EXIT

changed_files() {
  if [ "$staged" -eq 1 ]; then
    git diff --cached --name-only --diff-filter=ACMRD
  else
    # Before the first commit there's no HEAD: compare with git's empty tree instead.
    git diff --name-only "$(git rev-parse --verify -q HEAD || echo 4b825dc642cb6eb9a060e54bf8d69288fbee4904)"
    git ls-files --others --exclude-standard
  fi
}

# 1. Protected files: one shell glob per line (* also matches /). Lines starting with # are comments.
if [ "$fast" -eq 0 ] && [ -f .agent-kit/protected ] && git rev-parse --git-dir >/dev/null 2>&1; then
  changed="$tmp/changed"
  changed_files | sort -u > "$changed"
  while IFS= read -r file; do
    while IFS= read -r pattern || [ -n "$pattern" ]; do
      case "$pattern" in '' | '#'*) continue ;; esac
      # shellcheck disable=SC2254 # the pattern is meant to be a glob
      case "$file" in
        $pattern)
          echo "protected file changed: $file (it matches \"$pattern\" in .agent-kit/protected; remove that line if the change is intended)"
          failed=1
          ;;
      esac
    done < .agent-kit/protected
  done < "$changed"
fi

# 2. Anti-cheat (an optional component): new suppressions, skipped or deleted tests.
if [ "$fast" -eq 0 ] && [ -f .agent-kit/anti-cheat.sh ] && git rev-parse --git-dir >/dev/null 2>&1; then
  if [ "$staged" -eq 1 ]; then
    sh .agent-kit/anti-cheat.sh --staged || failed=1
  else
    sh .agent-kit/anti-cheat.sh || failed=1
  fi
fi

# The command with every {files} replaced by "$@": the command's own arguments (the files, or ".").
with_files() {
  # A quoted placeholder ("{files}" or '{files}') means the same: "$@" is already one argument per file.
  rest=$(printf '%s' "$1" | sed -e 's/"{files}"/{files}/g' -e "s/'{files}'/{files}/g")
  out=""
  while :; do
    case "$rest" in
      *'{files}'*)
        out="$out${rest%%\{files\}*}\"\$@\""
        rest=${rest#*\{files\}}
        ;;
      *)
        printf '%s' "$out$rest"
        return
        ;;
    esac
  done
}

# 3. Commands: one "name: command" per line, in a [fast] or [gate] section. Runs the lines of one tier; the first
# pass also reports malformed lines. Read on fd 3 so a command can't swallow the rest of the file.
run_tier() {
  tier=$1
  report=$2
  shift 2
  if [ "$#" -eq 0 ]; then set -- .; fi
  section=gate
  number=0
  while IFS= read -r line <&3 || [ -n "$line" ]; do
    number=$((number + 1))
    case "$line" in
      '' | '#'*) continue ;;
      '[fast]')
        section=fast
        continue
        ;;
      '[gate]')
        section=gate
        continue
        ;;
      '['*)
        if [ "$report" -eq 1 ]; then
          echo ".agent-kit/checks.conf line $number: unknown section $line (use [fast] or [gate])"
          failed=1
        fi
        section=unknown
        continue
        ;;
      *:*) ;;
      *)
        if [ "$report" -eq 1 ]; then
          echo ".agent-kit/checks.conf line $number isn't \"name: command\": $line"
          failed=1
        fi
        continue
        ;;
    esac
    [ "$section" = "$tier" ] || continue
    name=${line%%:*}
    command=$(printf '%s' "${line#*:}" | sed 's/^[[:space:]]*//')
    if sh -c "$(with_files "$command")" sh "$@" </dev/null >"$tmp/output" 2>&1; then
      passed="${passed:+$passed, }$name"
    else
      echo "check $name FAILED: $command"
      cat "$tmp/output"
      failed=1
    fi
  done 3< .agent-kit/checks.conf
}

if [ -f .agent-kit/checks.conf ]; then
  run_tier fast 1 "$@"
  if [ "$fast" -eq 0 ]; then run_tier gate 0; fi
fi

if [ "$failed" -eq 0 ] && [ -n "$passed" ]; then echo "checks passed: $passed"; fi
exit "$failed"
