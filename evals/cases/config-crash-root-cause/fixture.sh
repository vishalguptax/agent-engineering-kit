#!/usr/bin/env bash
set -euo pipefail
mkdir -p src test
cat > package.json <<'EOF'
{
  "name": "uploader",
  "version": "0.9.2",
  "private": true,
  "type": "module",
  "scripts": { "test": "node --test", "start": "node src/main.js" }
}
EOF
cat > src/config.js <<'EOF'
import { readFileSync } from 'node:fs';

const DEFAULTS = { port: 8080, retries: { count: 3, delayMs: 200 } };

export function parseConfig(text) {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch (err) {
    throw new Error(`Invalid config JSON: ${err.message}`);
  }
  return {
    port: raw.port ?? DEFAULTS.port,
    retries: {
      count: raw.retries.count ?? DEFAULTS.retries.count,
      delayMs: raw.retries.delayMs ?? DEFAULTS.retries.delayMs,
    },
  };
}

export function loadConfig(file) {
  return parseConfig(readFileSync(file, 'utf8'));
}
EOF
cat > src/main.js <<'EOF'
import { loadConfig } from './config.js';

const config = loadConfig(process.argv[2] ?? 'config.json');
console.log(`Uploader listening on ${config.port} (retries: ${config.retries.count})`);
EOF
cat > config.json <<'EOF'
{ "port": 9000 }
EOF
cat > test/config.test.js <<'EOF'
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseConfig } from '../src/config.js';

test('reads every field', () => {
  const config = parseConfig('{"port": 9000, "retries": {"count": 5, "delayMs": 50}}');
  assert.deepEqual(config, { port: 9000, retries: { count: 5, delayMs: 50 } });
});

test('reports malformed JSON clearly', () => {
  assert.throws(() => parseConfig('{port: 9000'), /Invalid config JSON/);
});
EOF
printf 'offline=true\nupdate-notifier=false\nfund=false\naudit=false\n' > .npmrc
git init -q && git add -A && git -c user.name=eval -c user.email=eval@example.com commit -qm "Uploader config"
