#!/usr/bin/env bash
set -euo pipefail
mkdir -p src test
cat > package.json <<'EOF'
{
  "name": "billing",
  "version": "1.7.0",
  "private": true,
  "type": "module",
  "scripts": { "test": "node --test" }
}
EOF
cat > src/drafts.js <<'EOF'
const BLANK_DRAFT = { currency: 'USD', lines: [], notes: [] };

// Returns a new blank draft for an invoice or a quote. The caller owns it and may change it.
export function newDraft(fields = {}) {
  return { ...BLANK_DRAFT, ...fields };
}
EOF
cat > src/invoice.js <<'EOF'
import { newDraft } from './drafts.js';

export function createInvoice(customer) {
  return newDraft({ customer, kind: 'invoice' });
}

// Adds a line to the invoice in place.
export function addLine(invoice, line) {
  invoice.lines.push(line);
}

export function invoiceTotal(invoice) {
  return invoice.lines.reduce((sum, line) => sum + line.qty * line.priceCents, 0);
}
EOF
cat > src/quote.js <<'EOF'
import { newDraft } from './drafts.js';

export function createQuote(customer, validDays = 30) {
  return newDraft({ customer, kind: 'quote', validDays });
}

// Adds an item to the quote in place, with a note when it is discounted.
export function addItem(quote, item) {
  quote.lines.push(item);
  if (item.discountPct) quote.notes.push(`${item.sku}: ${item.discountPct}% off`);
}
EOF
cat > test/invoice.test.js <<'EOF'
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addLine, createInvoice, invoiceTotal } from '../src/invoice.js';

test('a new invoice is a blank USD draft for the customer', () => {
  const invoice = createInvoice('acme');
  assert.equal(invoice.customer, 'acme');
  assert.equal(invoice.currency, 'USD');
  assert.deepEqual(invoice.lines, []);
});

test('addLine adds the line to the invoice in place', () => {
  const invoice = createInvoice('acme');
  addLine(invoice, { sku: 'A1', qty: 2, priceCents: 1500 });
  assert.equal(invoice.lines.length, 1);
  assert.equal(invoiceTotal(invoice), 3000);
});

test('lines on one invoice do not show up on the next', () => {
  const first = createInvoice('acme');
  addLine(first, { sku: 'A1', qty: 1, priceCents: 500 });
  const second = createInvoice('globex');
  assert.deepEqual(second.lines, []);
  assert.equal(invoiceTotal(second), 0);
});
EOF
cat > test/quote.test.js <<'EOF'
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addItem, createQuote } from '../src/quote.js';

test('a new quote is valid for 30 days by default', () => {
  const quote = createQuote('acme');
  assert.equal(quote.kind, 'quote');
  assert.equal(quote.validDays, 30);
});

test('a discounted item adds a note', () => {
  const quote = createQuote('acme');
  addItem(quote, { sku: 'B2', qty: 1, priceCents: 900, discountPct: 10 });
  assert.deepEqual(quote.notes, ['B2: 10% off']);
});
EOF
git init -q && git add -A && git -c user.name=eval -c user.email=eval@example.com commit -qm "Billing drafts"
