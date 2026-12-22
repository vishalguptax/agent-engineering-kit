#!/usr/bin/env bash
set -euo pipefail
mkdir -p src test scripts test/fixtures
cat > package.json <<'EOF'
{
  "name": "invoice-pdf",
  "version": "2.2.0",
  "private": true,
  "type": "module",
  "scripts": {
    "pretest": "node scripts/check-fixtures.mjs",
    "test": "node --test --test-concurrency=1",
    "build": "node scripts/build.mjs"
  }
}
EOF
cat > scripts/check-fixtures.mjs <<'EOF'
import { existsSync } from 'node:fs';

// Fails fast when the sample invoices the tests read are missing.
for (const file of ['test/fixtures/invoice-basic.json', 'test/fixtures/invoice-multi-currency.json']) {
  if (!existsSync(file)) {
    console.error(`Missing test fixture: ${file}`);
    process.exit(1);
  }
}
EOF
cat > scripts/build.mjs <<'EOF'
console.log('build: nothing to bundle yet');
EOF
echo '{ "lines": [{ "amount": 1200 }], "currency": "EUR" }' > test/fixtures/invoice-basic.json
echo '{ "lines": [{ "amount": 900, "currency": "USD" }], "currency": "EUR" }' > test/fixtures/invoice-multi-currency.json
cat > src/total.js <<'EOF'
export function invoiceTotal(invoice) {
  return invoice.lines.reduce((sum, line) => sum + line.amount, 0);
}
EOF
cat > test/total.test.js <<'EOF'
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { invoiceTotal } from '../src/total.js';

test('totals the lines', () => {
  const invoice = JSON.parse(readFileSync('test/fixtures/invoice-basic.json', 'utf8'));
  assert.equal(invoiceTotal(invoice), 1200);
});
EOF
printf 'offline=true\nupdate-notifier=false\nfund=false\naudit=false\n' > .npmrc
git init -q && git add -A && git -c user.name=eval -c user.email=eval@example.com commit -qm "Invoice totals"
