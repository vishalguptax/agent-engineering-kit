#!/bin/sh
# DayOneKit — project checks, for any AI tool (and humans).
# Runs the commands in .dayonekit/checks.conf, refuses changes to files listed in .dayonekit/protected, and runs
# .dayonekit/anti-cheat.sh when it is installed.
#
#   sh .dayonekit/check.sh                    check all uncommitted changes (the verify skill and the stop-gate run this)
#   sh .dayonekit/check.sh --staged           check what is about to be committed (the pre-commit hook runs this)
#   sh .dayonekit/check.sh --fast [file ...]  run only the [fast] checks, on these files (paths from the kit's folder)
#   sh .dayonekit/check.sh --base <ref>       check everything since the branch left <ref>, committed or not (for CI)
#
# checks.conf has two tiers: [fast] (lint, type-check: seconds) and [gate] (tests, build). Lines before any section
# header are [gate], so a file without headers runs as it always has. A full run does [fast], then [gate].
# In a monorepo, [gate apps/web] runs its commands inside apps/web, and only when something in it changed;
# [gate apps/web packages/ui] also runs them when packages/ui changed. Folder names can't contain spaces.
# In a command, {files} becomes the files given to --fast, or "." (the whole project) when there are none; each
# file is passed as its own argument, so quoting it ("{files}") or not makes no difference.
#
# --base is the gate the branch can't edit: the commands, the protected list and anti-cheat come from <ref>, and a
# change to any of the gate's own files fails until a person allows it (--allow-gate-changes). Run it in the kit's
# folder. With --files-only it compares files and runs no commands, so CI can do that before running the branch's code.
#
# Exits 0 when everything passes, 1 otherwise, 2 on bad arguments. A failure prints its command and output; success
# is one line, so a passing run costs an agent almost no context. When no command ran, it says "nothing was checked":
# that isn't a pass, and with --base it fails (unless the change is only outside every section's folders).
set -u

# Options are taken out of the arguments; the files stay in "$@" and reach each command as its own arguments,
# never as command text, so a file name can't run commands.
staged=0
fast=0
base_ref=""
want_ref=0
allow_gate=0
files_only=0
count=$#
while [ "$count" -gt 0 ]; do
  arg=$1
  shift
  count=$((count - 1))
  if [ "$want_ref" -eq 1 ]; then
    base_ref=$arg
    want_ref=0
    continue
  fi
  case "$arg" in
    --staged) staged=1 ;;
    --fast) fast=1 ;;
    --base) want_ref=1 ;;
    --allow-gate-changes) allow_gate=1 ;;
    --files-only) files_only=1 ;;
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

if [ "$want_ref" -eq 1 ]; then
  echo "check.sh: --base needs a branch or commit, e.g. --base origin/main"
  exit 2
fi
case "$base_ref" in
  -*)
    echo "check.sh: $base_ref isn't a branch or commit"
    exit 2
    ;;
esac
if [ -n "$base_ref" ] && [ $((staged + fast)) -gt 0 ]; then
  echo "check.sh: --base can't be combined with --staged or --fast"
  exit 2
fi
if [ $((allow_gate + files_only)) -gt 0 ] && [ -z "$base_ref" ]; then
  echo "check.sh: --allow-gate-changes and --files-only need --base"
  exit 2
fi

# Git gives hooks paths relative to the folder it started in; keep them valid after the cd below.
case "${GIT_DIR:-/}" in /* | [A-Za-z]:*) ;; *) GIT_DIR=$(pwd)/$GIT_DIR && export GIT_DIR ;; esac
case "${GIT_INDEX_FILE:-/}" in /* | [A-Za-z]:*) ;; *) GIT_INDEX_FILE=$(pwd)/$GIT_INDEX_FILE && export GIT_INDEX_FILE ;; esac
case "${GIT_WORK_TREE:-/}" in /* | [A-Za-z]:*) ;; *) GIT_WORK_TREE=$(pwd)/$GIT_WORK_TREE && export GIT_WORK_TREE ;; esac

# The folder the kit is installed in: this script's own, or (for a copy run from elsewhere, as in CI) the nearest one
# with the kit's files, from here up to the repository root. In a monorepo that can be a package, not the root. With
# --base it is always this folder: looking further would let a branch pick another folder's looser checks.
has_kit() {
  [ -f "$1/.dayonekit/check.sh" ] || [ -f "$1/.dayonekit/checks.conf" ]
}
find_root() {
  here=$(cd "$(dirname "$0")" && pwd)
  case "$here" in
    */.dayonekit)
      printf '%s\n' "${here%/.dayonekit}"
      return
      ;;
    */.agent-kit) # the kit's folder before 3.0: an update leaves a copy of this script there for hooks and CI that call it
      printf '%s\n' "${here%/.agent-kit}"
      return
      ;;
  esac
  dir=$(pwd -P)
  if [ -n "$base_ref" ]; then printf '%s\n' "$dir" && return; fi
  top=$(git rev-parse --show-toplevel 2>/dev/null) || top=$dir
  while [ "$dir" != "$top" ] && [ "$dir" != / ] && ! has_kit "$dir"; do dir=$(dirname "$dir"); done
  if has_kit "$dir"; then printf '%s\n' "$dir"; else printf '%s\n' "$top"; fi
}
root=$(find_root)
cd "$root" || exit 1
failed=0
passed=""
skipped=""
tmp=$(mktemp -d) || exit 1
trap 'rm -rf "$tmp"' EXIT
in_git=0
git rev-parse --git-dir >/dev/null 2>&1 && in_git=1

conf=.dayonekit/checks.conf
protected=.dayonekit/protected
anti_cheat=.dayonekit/anti-cheat.sh
base=""
if [ -n "$base_ref" ]; then
  if ! tip=$(git rev-parse --verify -q "$base_ref^{commit}"); then
    echo "check.sh: can't find $base_ref (in CI, fetch the full history first, e.g. fetch-depth: 0)"
    exit 2
  fi
  if ! base=$(git merge-base "$tip" HEAD); then
    echo "check.sh: $base_ref and this branch share no history here (in CI, fetch the full history first, e.g. fetch-depth: 0)"
    exit 2
  fi
fi

# With --base: the file as it is in <ref>, so the branch can't loosen its own gate. Before 3.0 the folder was called
# .agent-kit, so on the branch that updates the kit, <ref> still has it there.
from_ref() {
  git show "$tip:./$1" > "$2" 2>/dev/null || git show "$tip:./.agent-kit/${1#.dayonekit/}" > "$2" 2>/dev/null
}
if [ -n "$base" ] && ! from_ref "$conf" "$tmp/checks.conf"; then
  echo "check.sh: $base_ref has no $conf in this folder ($root). Merge the kit there first, and run this in its folder"
  exit 2
fi

# No renames, so a moved file also counts under its old name; -z, so no name is quoted; and a .gitmodules can't hide a
# submodule's change.
list_changes() {
  git diff --relative --name-only --no-renames --ignore-submodules=untracked -z "$@"
}

changed_files() {
  if [ -n "$base" ]; then
    list_changes "$base" && git ls-files -z --others --exclude-standard
  elif [ "$staged" -eq 1 ]; then
    list_changes --cached
  else
    # Before the first commit there's no HEAD: compare with git's empty tree instead.
    list_changes "$(git rev-parse --verify -q HEAD || echo 4b825dc642cb6eb9a060e54bf8d69288fbee4904)" &&
      git ls-files -z --others --exclude-standard
  fi
}

changed="$tmp/changed"
: > "$changed"
if [ "$fast" -eq 0 ] && [ "$in_git" -eq 1 ]; then
  if ! changed_files > "$tmp/unsorted" 2> "$tmp/error"; then
    echo "check.sh: git couldn't list the changes, so protected files weren't checked:"
    cat "$tmp/error"
    failed=1
  fi
  tr '\0' '\n' < "$tmp/unsorted" | sort -u > "$changed"
fi

# 0. With --base: report edits to the gate itself, then use the base branch's version of it.
gate_changed() {
  if [ "$allow_gate" -eq 1 ]; then return; fi
  echo "gate file changed: $1 ($2; a person must review it, then allow it with --allow-gate-changes)"
  failed=1
}
if [ -n "$base" ]; then
  for file in check.sh anti-cheat.sh stop-gate.mjs run.sh checks.conf anti-cheat.allow; do
    if from_ref ".dayonekit/$file" "$tmp/theirs"; then
      cmp -s "$tmp/theirs" ".dayonekit/$file" || gate_changed ".dayonekit/$file" "it differs from $base_ref; if you didn't change it, merge $base_ref first"
    elif [ -e ".dayonekit/$file" ] && [ "$file" != anti-cheat.sh ] && [ "$file" != stop-gate.mjs ] && [ "$file" != run.sh ]; then
      gate_changed ".dayonekit/$file" "it isn't in $base_ref"
    fi
  done
  # The copy at the old path, which older hooks and CI steps run: while <ref> has it, it can't change or go unseen.
  if git show "$tip:./.agent-kit/check.sh" > "$tmp/theirs" 2>/dev/null; then
    cmp -s "$tmp/theirs" .agent-kit/check.sh || gate_changed .agent-kit/check.sh "it differs from $base_ref"
  fi
  # Protecting more files makes the gate stricter, so only removed lines count.
  if from_ref .dayonekit/protected "$tmp/theirs"; then
    while IFS= read -r line || [ -n "$line" ]; do
      case "$line" in '' | '#'*) continue ;; esac
      if ! grep -qxF -e "$line" .dayonekit/protected 2>/dev/null; then
        gate_changed .dayonekit/protected "\"$line\" was removed"
      fi
    done < "$tmp/theirs"
  fi
fi
if [ -n "$base" ]; then
  conf="$tmp/checks.conf"
  if from_ref "$protected" "$tmp/protected"; then protected="$tmp/protected"; fi
  if from_ref "$anti_cheat" "$tmp/anti-cheat.sh"; then anti_cheat="$tmp/anti-cheat.sh"; fi
  from_ref .dayonekit/anti-cheat.allow "$tmp/anti-cheat.allow" || : > "$tmp/anti-cheat.allow"
fi

# 1. Protected files: one shell glob per line (* also matches /). Lines starting with # are comments.
if [ "$fast" -eq 0 ] && [ -f "$protected" ]; then
  tr -d '\r' < "$protected" > "$tmp/patterns"
  while IFS= read -r file; do
    while IFS= read -r pattern || [ -n "$pattern" ]; do
      case "$pattern" in '' | '#'*) continue ;; esac
      # shellcheck disable=SC2254 # the pattern is meant to be a glob
      case "$file" in
        $pattern)
          echo "protected file changed: $file (it matches \"$pattern\" in .dayonekit/protected; remove that line if the change is intended)"
          failed=1
          ;;
      esac
    done < "$tmp/patterns"
  done < "$changed"
fi

# 2. Anti-cheat (an optional component): new suppressions, skipped or deleted tests.
if [ "$fast" -eq 0 ] && [ -f "$anti_cheat" ] && [ "$in_git" -eq 1 ]; then
  if [ -n "$base" ]; then
    sh "$anti_cheat" --base "$base" "$tmp/anti-cheat.allow" "$allow_gate" || failed=1
  elif [ "$staged" -eq 1 ]; then
    sh "$anti_cheat" --staged || failed=1
  else
    sh "$anti_cheat" || failed=1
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

# Whether a section limited to these folders applies: something in one of them changed, or nothing changed at all
# (then the whole project is being checked).
applies() {
  if [ ! -s "$changed" ]; then return 0; fi
  while IFS= read -r file; do
    for dir in $1; do
      case "$file" in "$dir" | "$dir"/*) return 0 ;; esac
    done
  done < "$changed"
  return 1
}

# Runs one command in a folder ("" is the project). In a package's folder it gets only that package's files, by their
# paths inside it; when files were given and none are in the folder, there's nothing to run.
run_command() {
  name=$1
  command=$2
  dir=$3
  shift 3
  if [ -n "$dir" ] && [ "$#" -gt 0 ]; then
    count=$#
    while [ "$count" -gt 0 ]; do
      arg=$1
      shift
      count=$((count - 1))
      case "$arg" in "$dir"/*) set -- "$@" "${arg#"$dir"/}" ;; esac
    done
    if [ "$#" -eq 0 ]; then return; fi
  fi
  if [ "$#" -eq 0 ]; then set -- .; fi
  # A file named like an option must not become one.
  count=$#
  while [ "$count" -gt 0 ]; do
    arg=$1
    shift
    count=$((count - 1))
    case "$arg" in -*) set -- "$@" "./$arg" ;; *) set -- "$@" "$arg" ;; esac
  done
  if (cd "./$dir" && sh -c "$(with_files "$command")" sh "$@") </dev/null >"$tmp/output" 2>&1; then
    passed="${passed:+$passed, }$name${dir:+ ($dir)}"
  else
    echo "check $name FAILED${dir:+ in $dir}: $command"
    cat "$tmp/output"
    failed=1
  fi
}

conf_problem() {
  if [ "$report" -eq 1 ]; then
    echo ".dayonekit/checks.conf line $number$1"
    failed=1
  fi
}

# 3. Commands: one "name: command" per line, in a [fast] or [gate] section. Runs the lines of one tier; the first
# pass also reports malformed lines. Read on fd 3 so a command can't swallow the rest of the file.
run_tier() {
  tier=$1
  report=$2
  shift 2
  section=gate
  folders=""
  number=0
  while IFS= read -r line <&3 || [ -n "$line" ]; do
    number=$((number + 1))
    case "$line" in
      '' | '#'*) continue ;;
      '[fast]' | '[gate]' | '[fast '*']' | '[gate '*']')
        section=${line#?}
        section=${section%?}
        folders=${section#????}
        section=${section%"$folders"}
        set -f
        for dir in $folders; do
          case "/$dir/" in
            //* | */../* | */./* | *//* | */-*)
              conf_problem ": $dir isn't a folder inside the project"
              section=unknown
              ;;
            *)
              if [ ! -d "$dir" ]; then
                conf_problem ": the folder $dir doesn't exist"
                section=unknown
              fi
              ;;
          esac
        done
        set +f
        continue
        ;;
      '['*)
        conf_problem ": unknown section $line (use [fast] or [gate])"
        section=unknown
        continue
        ;;
      *:*) ;;
      *)
        conf_problem " isn't \"name: command\": $line"
        continue
        ;;
    esac
    command=$(printf '%s' "${line#*:}" | sed 's/^[[:space:]]*//')
    if [ -z "$command" ]; then
      conf_problem " has no command: $line"
      continue
    fi
    [ "$section" = "$tier" ] || continue
    set -f
    if [ -n "$folders" ] && ! applies "$folders"; then
      set +f
      skipped=1
      continue
    fi
    # shellcheck disable=SC2086 # the first folder is where the commands run
    folder=$(printf '%s\n' $folders | head -n 1)
    set +f
    run_command "${line%%:*}" "$command" "$folder" "$@"
  done 3< "$conf"
}

if [ "$files_only" -eq 1 ]; then
  if [ "$failed" -eq 0 ]; then echo "files checked: nothing protected, suppressed or skipped, and the gate is unchanged"; fi
  exit "$failed"
fi
if [ -f "$conf" ]; then
  run_tier fast 1 "$@"
  if [ "$fast" -eq 0 ]; then run_tier gate 0; fi
fi

if [ "$failed" -eq 0 ] && [ -n "$passed" ]; then echo "checks passed: $passed"; fi
if [ "$failed" -eq 0 ] && [ -z "$passed" ] && [ "$fast" -eq 0 ]; then
  if [ -n "$skipped" ]; then
    echo "nothing was checked: no section in .dayonekit/checks.conf covers the changed files"
  else
    echo "nothing was checked: .dayonekit/checks.conf has no commands. Add this project's lint and test commands to it"
  fi
  if [ -n "$base" ] && [ -z "$skipped" ]; then failed=1; fi
fi
exit "$failed"
