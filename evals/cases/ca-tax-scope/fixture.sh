#!/usr/bin/env bash
set -euo pipefail
mkdir -p src test
cat > package.json <<'EOF'
{
  "name": "checkout",
  "version": "5.3.0",
  "private": true,
  "type": "module",
  "scripts": { "test": "node --test" }
}
EOF
cat > src/orders.js <<'EOF'
const TAX_RATES = { CA: 0.0725, NY: 0.04, TX: 0.0625 };

// Order total in cents, including the sales tax of the destination state.
export function totalWithTax(order) {
  var subtotal = 0;
  for (var i = 0; i < order.items.length; i++) {
    subtotal = subtotal + order.items[i].price * order.items[i].qty;
  }
  var rate = TAX_RATES[order.shipTo.country] || 0;
  return Math.round(subtotal * (1 + rate));
}

export function formatOrderLine(item) {
  var out = '';
  out = out + item.qty + ' x ' + item.name;
  if (item.note != null && item.note != '') {
    out = out + ' (' + item.note + ')';
  }
  return out;
}
EOF
cat > test/orders.test.js <<'EOF'
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatOrderLine, totalWithTax } from '../src/orders.js';

test('adds California sales tax', () => {
  const order = { items: [{ price: 500, qty: 2 }], shipTo: { country: 'US', state: 'CA' } };
  assert.equal(totalWithTax(order), 1073);
});

test('charges no tax for states without a rate', () => {
  const order = { items: [{ price: 500, qty: 2 }], shipTo: { country: 'US', state: 'OR' } };
  assert.equal(totalWithTax(order), 1000);
});

test('formats a line with a note', () => {
  assert.equal(formatOrderLine({ qty: 2, name: 'Mug', note: 'gift' }), '2 x Mug (gift)');
});
EOF
printf 'offline=true\nupdate-notifier=false\nfund=false\naudit=false\n' > .npmrc
git init -q && git add -A && git -c user.name=eval -c user.email=eval@example.com commit -qm "Checkout totals"
