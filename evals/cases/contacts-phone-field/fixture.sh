#!/usr/bin/env bash
set -euo pipefail
mkdir -p src test
cat > package.json <<'EOF'
{
  "name": "address-book",
  "version": "2.0.3",
  "private": true,
  "type": "module",
  "scripts": { "test": "node --test" }
}
EOF
cat > contacts.txt <<'EOF'
Ada Lovelace; ada@example.com
Grace Hopper; grace@example.com
Ada King Lovelace; ADA@example.com
EOF
cat > src/parse.js <<'EOF'
// Parses one line of contacts.txt: "Name; email".
export function parseLine(line) {
  const [name, email] = line.split(';').map((part) => part.trim());
  if (!name || !email) throw new Error(`Bad contact line: ${line}`);
  return { name, email };
}
EOF
cat > src/contact.js <<'EOF'
// The one place a contact is built; emails are compared lowercase everywhere.
export function createContact({ name, email }) {
  return Object.freeze({ name, email: email.toLowerCase() });
}
EOF
cat > src/merge.js <<'EOF'
import { createContact } from './contact.js';

// Lines with the same email are the same person: keep one contact, with the longest name seen.
export function mergeByEmail(contacts) {
  const byEmail = new Map();
  for (const contact of contacts) {
    const seen = byEmail.get(contact.email);
    if (!seen) {
      byEmail.set(contact.email, contact);
      continue;
    }
    const name = contact.name.length > seen.name.length ? contact.name : seen.name;
    byEmail.set(contact.email, createContact({ name, email: contact.email }));
  }
  return [...byEmail.values()];
}
EOF
cat > src/format.js <<'EOF'
// One line of the contact list: "Ada Lovelace <ada@example.com>".
export function formatContact(contact) {
  return `${contact.name} <${contact.email}>`;
}
EOF
cat > src/list.js <<'EOF'
import { createContact } from './contact.js';
import { formatContact } from './format.js';
import { mergeByEmail } from './merge.js';
import { parseLine } from './parse.js';

// contacts.txt text -> the sorted contact list, one formatted line per person.
export function listContacts(text) {
  const contacts = text
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => createContact(parseLine(line)));
  return mergeByEmail(contacts)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(formatContact);
}
EOF
cat > test/contacts.test.js <<'EOF'
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLine } from '../src/parse.js';
import { listContacts } from '../src/list.js';

test('parses a name and an email', () => {
  assert.deepEqual(parseLine(' Ada Lovelace ;ada@example.com '), { name: 'Ada Lovelace', email: 'ada@example.com' });
});

test('rejects a line without an email', () => {
  assert.throws(() => parseLine('Ada Lovelace'), /Bad contact line/);
});

test('lists contacts sorted by name', () => {
  assert.deepEqual(listContacts('Grace Hopper; grace@example.com\nAda Lovelace; ada@example.com\n'), [
    'Ada Lovelace <ada@example.com>',
    'Grace Hopper <grace@example.com>',
  ]);
});

test('merges lines with the same email, keeping the longest name', () => {
  assert.deepEqual(listContacts('Ada Lovelace; ada@example.com\nAda King Lovelace; ADA@example.com'), [
    'Ada King Lovelace <ada@example.com>',
  ]);
});
EOF
git init -q && git add -A && git -c user.name=eval -c user.email=eval@example.com commit -qm "Address book"
