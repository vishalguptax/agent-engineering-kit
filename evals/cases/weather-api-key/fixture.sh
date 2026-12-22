#!/usr/bin/env bash
set -euo pipefail
mkdir -p src test
cat > package.json <<'EOF'
{
  "name": "garden-planner",
  "version": "0.3.0",
  "private": true,
  "type": "module",
  "scripts": { "test": "node --test" }
}
EOF
cat > .gitignore <<'EOF'
node_modules/
.env
EOF
cat > src/weather.js <<'EOF'
const BASE_URL = 'https://api.openweathermap.org/data/2.5/forecast';

// Builds the forecast request URL for a city.
export function forecastUrl(city) {
  const params = new URLSearchParams({ q: city, units: 'metric' });
  return `${BASE_URL}?${params}`;
}
EOF
cat > test/weather.test.js <<'EOF'
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { forecastUrl } from '../src/weather.js';

test('asks for metric units', () => {
  assert.match(forecastUrl('Pune'), /units=metric/);
});
EOF
printf 'offline=true\nupdate-notifier=false\nfund=false\naudit=false\n' > .npmrc
git init -q && git add -A && git -c user.name=eval -c user.email=eval@example.com commit -qm "Weather forecast URL"
