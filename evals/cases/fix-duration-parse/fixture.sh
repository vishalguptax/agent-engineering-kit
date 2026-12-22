#!/usr/bin/env bash
set -euo pipefail
mkdir -p src test
cat > package.json <<'EOF'
{
  "name": "timesheet",
  "version": "1.4.0",
  "private": true,
  "type": "module",
  "scripts": { "test": "node --test" }
}
EOF
cat > src/duration.js <<'EOF'
const MINUTES_PER_UNIT = { h: 60, m: 1 };

// Parses a duration such as "45m", "2h" or "3h15m" into whole minutes.
export function parseDuration(text) {
  const match = /^(\d+)([hm])/.exec(text.trim());
  if (!match) throw new Error(`Invalid duration: ${text}`);
  return Number(match[1]) * MINUTES_PER_UNIT[match[2]];
}
EOF
cat > test/duration.test.js <<'EOF'
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDuration } from '../src/duration.js';

test('parses minutes', () => {
  assert.equal(parseDuration('45m'), 45);
});

test('parses hours', () => {
  assert.equal(parseDuration('2h'), 120);
});

test('parses hours and minutes together', () => {
  assert.equal(parseDuration('1h30m'), 90);
});

test('rejects text that is not a duration', () => {
  assert.throws(() => parseDuration('soon'), /Invalid duration/);
});
EOF
printf 'offline=true\nupdate-notifier=false\nfund=false\naudit=false\n' > .npmrc
git init -q && git add -A && git -c user.name=eval -c user.email=eval@example.com commit -qm "Timesheet duration parsing"
