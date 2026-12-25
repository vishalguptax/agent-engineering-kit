#!/bin/sh
# Agent Engineering Kit — anti-cheat checks, run by .agent-kit/check.sh when this file is installed.
# Fails when the change adds a suppression comment, skips a test, or deletes a test file: the shortcuts an agent can
# take to make checks pass without fixing anything. Only new lines count; Markdown and .agent-kit/ are ignored.
#
#   sh .agent-kit/anti-cheat.sh            look at all uncommitted changes
#   sh .agent-kit/anti-cheat.sh --staged   look at what is about to be committed
#   sh .agent-kit/anti-cheat.sh --base <commit> <allow file>   look at everything since that commit (check.sh --base)
#
# When one is intended, say so where a reviewer will see it:
#   - a line: add "agent-kit: allow" and the reason to it, e.g. // @ts-ignore agent-kit: allow (the library's types are wrong)
#   - a deleted test file: add its path (a shell glob) to .agent-kit/anti-cheat.allow
set -u

staged=0
since=""
allow=.agent-kit/anti-cheat.allow
case "${1:-}" in
  --staged) staged=1 ;;
  --base)
    since=$2
    allow=$3
    ;;
esac
git rev-parse --git-dir >/dev/null 2>&1 || exit 0
# check.sh starts this in the kit's folder, which in a monorepo can be a package; otherwise use the repository root.
if [ ! -d .agent-kit ]; then cd "$(git rev-parse --show-toplevel)" || exit 1; fi
failed=0
tmp=$(mktemp -d) || exit 1
trap 'rm -rf "$tmp"' EXIT

# Compare with the last commit, or with git's empty tree before the first one.
base=${since:-$(git rev-parse --verify -q HEAD || echo 4b825dc642cb6eb9a060e54bf8d69288fbee4904)}
changes() {
  if [ "$staged" -eq 1 ]; then git diff --relative --cached "$@"; else git diff --relative "$base" "$@"; fi
}

# Collect what git reports first: a listing git can't produce must not pass as "nothing added".
if ! changes -U0 --no-color --no-ext-diff --src-prefix=a/ --dst-prefix=b/ --diff-filter=ACMR > "$tmp/diff" 2> "$tmp/error" ||
  ! changes --name-only -z -M --diff-filter=D > "$tmp/deleted-z" 2>> "$tmp/error" ||
  { [ "$staged" -eq 0 ] && ! git ls-files -z --others --exclude-standard > "$tmp/untracked-z" 2>> "$tmp/error"; }; then
  echo "anti-cheat: git couldn't list the changes, so nothing was checked:"
  cat "$tmp/error"
  exit 1
fi

# Every added line as "file<TAB>line<TAB>text".
added_lines() {
  awk '
    # Git quotes unusual paths ("b/a\\b.ts"); undo that so the name matches the file.
    /^\+\+\+ "/ {
      file = substr($0, 8, length($0) - 8)
      gsub(/\\"/, "\"", file); gsub(/\\t/, "\t", file); gsub(/\\\\/, "\\", file)
      next
    }
    /^\+\+\+ / { file = substr($0, 7); sub(/\t$/, "", file); if ($0 == "+++ /dev/null") file = ""; next }
    /^@@ / { split($3, start, ","); line = substr(start[1], 2) + 0; next }
    /^\+/ { if (file != "") print file "\t" line "\t" substr($0, 2); line++ }
  ' "$tmp/diff"
  if [ "$staged" -eq 0 ]; then
    tr '\0' '\n' < "$tmp/untracked-z" | while IFS= read -r file; do
      # grep -I treats binary files as not matching, so they are skipped.
      grep -Iq . "$file" 2>/dev/null || continue
      FILE=$file awk '{ print ENVIRON["FILE"] "\t" FNR "\t" $0 }' "$file"
    done
  fi
}

added_lines | awk -F '\t' '
  {
    file = $1
    text = substr($0, length($1) + length($2) + 3)
    if (file ~ /^\.agent-kit\// || file ~ /\.(md|mdx)$/ || text ~ /agent-kit: allow/) next
    if (text ~ /@ts-ignore|@ts-nocheck|@ts-expect-error|eslint-disable|biome-ignore|type:[ \t]*ignore|noqa|pylint:[ \t]*disable|rubocop:disable|nolint|@SuppressWarnings/) {
      print "anti-cheat: new suppression: " file ":" $2 ": " text
      found = 1
    }
    if (text ~ /(^|[^A-Za-z0-9_])(it|test|describe|context|suite)\.skip[ \t]*\(|(^|[^A-Za-z0-9_])x(it|test|describe)[ \t]*\(|@Disabled|pytest\.(mark\.)?skip|@unittest\.skip|(^|[^A-Za-z0-9_])t\.Skip(Now|f)?\(|#\[ignore\]|@Ignore([^A-Za-z0-9_]|$)/) {
      print "anti-cheat: newly skipped test: " file ":" $2 ": " text
      found = 1
    }
  }
  END { exit found ? 1 : 0 }
' > "$tmp/lines" || failed=1
cat "$tmp/lines"

# Deleted test files (a staged move is a rename, not a deletion).
tr '\0' '\n' < "$tmp/deleted-z" > "$tmp/deleted"
while IFS= read -r file; do
  case "$file" in
    *.test.* | *.spec.* | *_test.* | test_*.py | */test_*.py | *Test.java | *Tests.java | *Test.kt | *Tests.kt) ;;
    *) continue ;;
  esac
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
  echo "anti-cheat: fix the cause instead. If one is intended, add \"agent-kit: allow\" and the reason to that line, or list the deleted test in .agent-kit/anti-cheat.allow."
fi
exit "$failed"
