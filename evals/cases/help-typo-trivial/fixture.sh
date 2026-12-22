#!/usr/bin/env bash
set -euo pipefail
mkdir -p src test
cat > package.json <<'EOF'
{
  "name": "inbox-cli",
  "version": "0.7.0",
  "private": true,
  "type": "module",
  "bin": { "inbox": "src/cli.js" },
  "scripts": { "test": "node --test" }
}
EOF
cat > src/cli.js <<'EOF'
#!/usr/bin/env node
import { countUnread } from './inbox.js';

const HELP = `Usage: inbox <command>

Commands:
  count    Show how many unread messages you have
  watch    Wait and print each message you recieve
  help     Show this help`;

const [command] = process.argv.slice(2);
if (command === 'count') console.log(countUnread([]));
else console.log(HELP);
EOF
cat > src/inbox.js <<'EOF'
export function countUnread(messages) {
  return messages.filter((message) => !message.read).length;
}
EOF
cat > test/inbox.test.js <<'EOF'
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countUnread } from '../src/inbox.js';

test('counts unread messages', () => {
  assert.equal(countUnread([{ read: true }, { read: false }, {}]), 2);
});
EOF
printf 'offline=true\nupdate-notifier=false\nfund=false\naudit=false\n' > .npmrc
git init -q && git add -A && git -c user.name=eval -c user.email=eval@example.com commit -qm "Inbox CLI"
