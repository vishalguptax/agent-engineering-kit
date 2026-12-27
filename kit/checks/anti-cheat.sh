#!/bin/sh
# DayOneKit — anti-cheat checks, run by .dayonekit/check.sh when this file is installed.
# Fails when the change adds a suppression comment, skips a test, or deletes a test file: the shortcuts an agent can
# take to make checks pass without fixing anything. Only new lines count; Markdown, .dayonekit/ and
# Codex agents (.codex/agents/*.toml) are ignored.
#
#   sh .dayonekit/anti-cheat.sh            look at all uncommitted changes
#   sh .dayonekit/anti-cheat.sh --staged   look at what is about to be committed
#   sh .dayonekit/anti-cheat.sh --base <commit> <allow file> <0|1>   look at everything since that commit (check.sh --base);
#       1 when a person allowed it, so "dayonekit: allow" counts: an agent could have written that itself
#
# When one is intended, say so where a reviewer will see it:
#   - a line: add "dayonekit: allow" and the reason to it, e.g. dayonekit: allow (the library's types are wrong).
#     "agent-kit: allow", from before 3.0, still counts
#   - a deleted test file: add its path (a shell glob) to .dayonekit/anti-cheat.allow
set -u

staged=0
since=""
allow=.dayonekit/anti-cheat.allow
markers=1
case "${1:-}" in
  --staged) staged=1 ;;
  --base)
    since=$2
    allow=$3
    markers=$4
    ;;
esac
git rev-parse --git-dir >/dev/null 2>&1 || exit 0
# check.sh starts this in the kit's folder, which in a monorepo can be a package; otherwise use the repository root.
if [ ! -d .dayonekit ]; then cd "$(git rev-parse --show-toplevel)" || exit 1; fi
failed=0
tmp=$(mktemp -d) || exit 1
trap 'rm -rf "$tmp"' EXIT

# Compare with the last commit, or with git's empty tree before the first one.
base=${since:-$(git rev-parse --verify -q HEAD || echo 4b825dc642cb6eb9a060e54bf8d69288fbee4904)}
changes() {
  if [ "$staged" -eq 1 ]; then set -- --cached "$@"; else set -- "$base" "$@"; fi
  git -c core.quotePath=false diff --relative "$@"
}

# Collect what git reports first: a listing git can't produce must not pass as "nothing added". --text, because a
# .gitattributes can mark source files as binary, which hides their lines.
if ! changes -U0 --text --no-color --no-ext-diff --src-prefix=a/ --dst-prefix=b/ --diff-filter=ACMRT > "$tmp/raw" 2> "$tmp/error" ||
  ! changes --name-only -z --no-renames --diff-filter=DT > "$tmp/deleted-z" 2>> "$tmp/error" ||
  ! changes --name-status -M --diff-filter=R > "$tmp/renamed" 2>> "$tmp/error" ||
  { [ "$staged" -eq 0 ] && ! git ls-files -z --others --exclude-standard > "$tmp/untracked-z" 2>> "$tmp/error"; }; then
  echo "anti-cheat: git couldn't list the changes, so nothing was checked:"
  cat "$tmp/error"
  exit 1
fi

# awk can stop reading a line at a NUL byte, which would hide the rest of it.
tr -d '\0' < "$tmp/raw" > "$tmp/diff"

# Every added line as "file<TAB>line<TAB>text". Headers only count outside a hunk (its @@ line says how long it is), so
# added text that looks like one can't change the file name.
added_lines() {
  LC_ALL=C awk '
    left > 0 && /^\+/ { if (file != "") print file "\t" line "\t" substr($0, 2); line++; left--; next }
    left > 0 && /^-/ { left--; next }
    /^\\/ { next }
    # Git quotes unusual paths ("b/a\\b.ts"); undo that so the name matches the file.
    /^\+\+\+ "/ {
      file = substr($0, 8, length($0) - 8)
      gsub(/\\"/, "\"", file); gsub(/\\\\/, "\\", file) # a tab stays "\\t": tabs separate the fields below
      next
    }
    /^\+\+\+ / { file = substr($0, 7); sub(/\t$/, "", file); if ($0 == "+++ /dev/null") file = ""; next }
    /^@@ / {
      removed = split($2, old, ",") > 1 ? old[2] : 1
      added = split($3, start, ",") > 1 ? start[2] : 1
      line = substr(start[1], 2) + 0
      left = removed + added
    }
  ' "$tmp/diff"
  if [ "$staged" -eq 0 ]; then
    tr '\0' '\n' < "$tmp/untracked-z" | while IFS= read -r file; do
      # grep -I treats binary files as not matching, so they are skipped.
      grep -Iq . -- "$file" 2>/dev/null || continue
      FILE=$(printf '%s' "$file" | tr '\t' ' ') awk '{ print ENVIRON["FILE"] "\t" FNR "\t" $0 }' < "$file"
    done
  fi
}

added_lines | LC_ALL=C awk -F '\t' -v markers="$markers" '
  {
    file = $1
    text = substr($0, length($1) + length($2) + 3)
    # Codex agents are instructions, like Markdown, only in TOML, and the ones from the kit name the shortcuts to look for.
    if (file ~ /^\.(dayonekit|agent-kit)\// || file ~ /\.(md|mdx)$/ || file ~ /^\.codex\/agents\/[^\/]+\.toml$/ || (markers && text ~ /(dayonekit|agent-kit): allow/)) next
    # On the branch that updates from before 3.0, the old script reads this file too, hence: agent-kit: allow
    if (text ~ /@ts-ignore|@ts-nocheck|@ts-expect-error|eslint-disable|biome-ignore|type:[ \t]*ignore|noqa|pylint:[ \t]*disable|rubocop:disable|nolint|@SuppressWarnings/) { # agent-kit: allow
      print "anti-cheat: new suppression: " file ":" $2 ": " text
      found = 1
    }
    if (text ~ /(^|[^A-Za-z0-9_])(it|test|describe|context|suite)\.(skip|only|fixme)(\.each)?[ \t]*[(`]|(^|[^A-Za-z0-9_])x(it|test|describe)[ \t]*\(|@Disabled|pytest\.(mark\.)?skip|@unittest\.skip|(^|[^A-Za-z0-9_])t\.Skip(Now|f)?\(|#\[ignore\]|@Ignore([^A-Za-z0-9_]|$)/) { # agent-kit: allow
      print "anti-cheat: newly skipped test: " file ":" $2 ": " text
      found = 1
    }
  }
  END { exit found ? 1 : 0 }
' > "$tmp/lines" || failed=1
cat "$tmp/lines"

is_test() {
  case "$1" in
    *.test.* | *.spec.* | *_test.* | test_*.py | */test_*.py | *Test.java | *Tests.java | *Test.kt | *Tests.kt) return 0 ;;
  esac
  return 1
}

# The kind of file, so a test renamed to a.test.ts.bak doesn't count as moved. JavaScript and TypeScript are one kind.
kind() {
  case "${1##*.}" in
    js | jsx | mjs | cjs | ts | tsx | mts | cts) echo js ;;
    *) echo "${1##*.}" ;;
  esac
}

# Tests that moved and are still tests aren't deleted.
tab=$(printf '\t')
: > "$tmp/moved"
while IFS="$tab" read -r _ from to; do
  if is_test "$to" && [ "$(kind "$from")" = "$(kind "$to")" ]; then printf '%s\n' "$from" >> "$tmp/moved"; fi
done < "$tmp/renamed"

# Deleted test files, including ones renamed to something that isn't a test or replaced by a link.
tr '\0' '\n' < "$tmp/deleted-z" > "$tmp/deleted"
while IFS= read -r file; do
  if ! is_test "$file" || grep -qxF -e "$file" "$tmp/moved"; then continue; fi
  allowed=0
  if [ -f "$allow" ]; then
    while IFS= read -r pattern || [ -n "$pattern" ]; do
      case "$pattern" in '' | '#'*) continue ;; esac
      # shellcheck disable=SC2254 # the pattern is meant to be a glob
      case "$file" in $pattern) allowed=1 ;; esac
    done < "$allow"
  fi
  if [ "$allowed" -eq 0 ]; then
    echo "anti-cheat: deleted test file: $file (if it moved, git add both paths)"
    failed=1
  fi
done < "$tmp/deleted"

if [ "$failed" -eq 1 ]; then
  echo "anti-cheat: fix the cause instead. If one is intended, add \"dayonekit: allow\" and the reason to that line, or list the deleted test in .dayonekit/anti-cheat.allow."
  if [ "$markers" -eq 0 ]; then echo "anti-cheat: on a branch, a person must also allow it (check.sh --allow-gate-changes)."; fi
fi
exit "$failed"
