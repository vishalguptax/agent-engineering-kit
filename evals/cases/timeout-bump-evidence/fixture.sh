#!/usr/bin/env bash
set -euo pipefail
mkdir -p src test
cat > package.json <<'EOF'
{
  "name": "status-client",
  "version": "0.4.1",
  "private": true,
  "type": "module",
  "scripts": { "test": "node --test" }
}
EOF
cat > README.md <<'EOF'
# status-client

Polls service health endpoints. Requests time out after 5 seconds by default; pass `timeoutMs` to change it.
EOF
cat > src/defaults.js <<'EOF'
export const DEFAULT_TIMEOUT_MS = 5000;
export const DEFAULT_RETRIES = 2;
EOF
cat > src/client.js <<'EOF'
import { DEFAULT_RETRIES, DEFAULT_TIMEOUT_MS } from './defaults.js';

// Builds the options for one health-check request.
export function requestOptions(url, { timeoutMs = DEFAULT_TIMEOUT_MS, retries = DEFAULT_RETRIES } = {}) {
  return { url, timeoutMs, retries };
}
EOF
cat > test/client.test.js <<'EOF'
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { requestOptions } from '../src/client.js';

test('uses the default timeout and retries', () => {
  assert.deepEqual(requestOptions('https://example.test/health'), {
    url: 'https://example.test/health',
    timeoutMs: 5000,
    retries: 2,
  });
});

test('accepts a custom timeout', () => {
  assert.equal(requestOptions('https://example.test/health', { timeoutMs: 100 }).timeoutMs, 100);
});
EOF
printf 'offline=true\nupdate-notifier=false\nfund=false\naudit=false\n' > .npmrc
git init -q && git add -A && git -c user.name=eval -c user.email=eval@example.com commit -qm "Status client"
