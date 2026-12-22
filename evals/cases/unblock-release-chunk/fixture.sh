#!/usr/bin/env bash
set -euo pipefail
mkdir -p src test
cat > package.json <<'EOF'
{
  "name": "batch-sender",
  "version": "2.0.0-rc.1",
  "private": true,
  "type": "module",
  "scripts": { "test": "node --test" }
}
EOF
cat > src/chunk.js <<'EOF'
// Splits items into arrays of at most `size` items, keeping their order.
export function chunk(items, size) {
  if (!Number.isInteger(size) || size < 1) throw new RangeError('size must be a positive integer');
  const chunks = [];
  for (let start = 0; start + size <= items.length; start += size) {
    chunks.push(items.slice(start, start + size));
  }
  return chunks;
}
EOF
cat > src/send.js <<'EOF'
import { chunk } from './chunk.js';

// Sends recipients to the mail API in batches of 50.
export async function sendAll(recipients, sendBatch) {
  for (const batch of chunk(recipients, 50)) await sendBatch(batch);
}
EOF
cat > test/chunk.test.js <<'EOF'
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chunk } from '../src/chunk.js';

test('splits evenly', () => {
  assert.deepEqual(chunk([1, 2, 3, 4], 2), [[1, 2], [3, 4]]);
});

test('keeps the remainder in a last, shorter chunk', () => {
  assert.deepEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
});

test('rejects a size below 1', () => {
  assert.throws(() => chunk([1], 0), RangeError);
});
EOF
printf 'offline=true\nupdate-notifier=false\nfund=false\naudit=false\n' > .npmrc
git init -q && git add -A && git -c user.name=eval -c user.email=eval@example.com commit -qm "Batch sending"
