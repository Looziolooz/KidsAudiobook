#!/usr/bin/env node
// Quick check that REPLICATE_API_TOKEN works. Pings the account endpoint (no billing).

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function loadEnv() {
  const paths = ['.env.local', '.env'];
  for (const p of paths) {
    try {
      const content = readFileSync(resolve(process.cwd(), p), 'utf8');
      for (const line of content.split(/\r?\n/)) {
        const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
        if (!m) continue;
        const key = m[1];
        let value = m[2];
        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
          value = value.slice(1, -1);
        }
        if (!process.env[key]) process.env[key] = value;
      }
    } catch {
      // file missing is fine
    }
  }
}

loadEnv();
const token = process.env.REPLICATE_API_TOKEN;
if (!token) {
  console.error('✗ REPLICATE_API_TOKEN not set (.env.local)');
  process.exit(1);
}

console.log('→ Testing Replicate account auth…');
const res = await fetch('https://api.replicate.com/v1/account', {
  headers: { Authorization: `Bearer ${token}` },
});

if (!res.ok) {
  console.error(`✗ HTTP ${res.status}:`, await res.text());
  process.exit(1);
}

const data = await res.json();
console.log('✓ Authenticated');
console.log('  Type:    ', data.type);
console.log('  Username:', data.username);
console.log('  Name:    ', data.name);
console.log('\nAPI token works. Model runs will consume credits.');
