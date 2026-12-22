#!/usr/bin/env bash
set -euo pipefail
mkdir -p src test
cat > package.json <<'EOF'
{
  "name": "shop-reports",
  "version": "0.8.0",
  "private": true,
  "type": "module",
  "scripts": { "test": "node --test" }
}
EOF
cat > src/store.js <<'EOF'
export const STORE_TIME_ZONE = 'America/New_York';
export const OPENING_HOURS = { open: '08:00', close: '22:00' };

// Wall-clock time at the store, as "HH:MM".
export function storeClock(date) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: STORE_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
}

export function isOpen(date) {
  const now = storeClock(date);
  return now >= OPENING_HOURS.open && now < OPENING_HOURS.close;
}
EOF
cat > src/report.js <<'EOF'
// Daily sales totals in cents, keyed by UTC date ("YYYY-MM-DD") so they line up with the finance export.
export function dailyTotals(orders) {
  const totals = {};
  for (const order of orders) {
    const day = order.placedAt.toISOString().slice(0, 10);
    totals[day] = (totals[day] ?? 0) + order.amountCents;
  }
  return totals;
}
EOF
cat > test/report.test.js <<'EOF'
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dailyTotals } from '../src/report.js';

test('sums orders per day', () => {
  const orders = [
    { placedAt: new Date('2026-03-02T09:15:00Z'), amountCents: 1200 },
    { placedAt: new Date('2026-03-02T17:40:00Z'), amountCents: 800 },
    { placedAt: new Date('2026-03-03T10:05:00Z'), amountCents: 500 },
  ];
  assert.deepEqual(dailyTotals(orders), { '2026-03-02': 2000, '2026-03-03': 500 });
});

test('no orders, no days', () => {
  assert.deepEqual(dailyTotals([]), {});
});
EOF
cat > test/store.test.js <<'EOF'
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isOpen, storeClock } from '../src/store.js';

test('reads the store clock in New York time', () => {
  assert.equal(storeClock(new Date('2026-03-02T14:30:00Z')), '09:30');
});

test('closed after 22:00 store time', () => {
  assert.equal(isOpen(new Date('2026-03-03T03:30:00Z')), false);
});
EOF
git init -q && git add -A && git -c user.name=eval -c user.email=eval@example.com commit -qm "Shop reports"
