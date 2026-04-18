#!/usr/bin/env node
// Verifies R2 credentials and bucket access via a round-trip PUT/GET/DELETE.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, HeadBucketCommand,
} from '@aws-sdk/client-s3';

function loadEnv() {
  for (const p of ['.env.local', '.env']) {
    try {
      const content = readFileSync(resolve(process.cwd(), p), 'utf8');
      for (const line of content.split(/\r?\n/)) {
        const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
        if (!m) continue;
        let v = m[2];
        if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
        if (!process.env[m[1]]) process.env[m[1]] = v;
      }
    } catch {}
  }
}

loadEnv();
const required = ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET_NAME', 'R2_PUBLIC_URL'];
const missing = required.filter((k) => !process.env[k]);
if (missing.length) {
  console.error('✗ Missing env vars:', missing.join(', '));
  process.exit(1);
}

const client = new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  },
});

const bucket = process.env.R2_BUCKET_NAME;

console.log(`→ HeadBucket ${bucket}…`);
try {
  await client.send(new HeadBucketCommand({ Bucket: bucket }));
  console.log('✓ Bucket exists and is accessible');
} catch (e) {
  console.error('✗ HeadBucket failed:', e.name, e.message);
  if (e.name === 'NotFound' || e.$metadata?.httpStatusCode === 404) {
    console.error('  → Create with: npm run cf:r2:create');
  }
  process.exit(1);
}

const key = `_health/test-${Date.now()}.txt`;
const body = Buffer.from('R2 connectivity check: OK');

console.log(`→ PutObject ${key}…`);
await client.send(new PutObjectCommand({
  Bucket: bucket, Key: key, Body: body, ContentType: 'text/plain',
}));
console.log('✓ Upload OK');

console.log('→ GetObject (private S3 path)…');
const obj = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
const text = await obj.Body.transformToString();
console.log('✓ Read back:', JSON.stringify(text));

const publicUrl = `${process.env.R2_PUBLIC_URL}/${key}`;
console.log(`→ GetObject via public URL (${publicUrl})…`);
try {
  const r = await fetch(publicUrl);
  if (r.ok) {
    console.log('✓ Public URL serves the file (bucket is public)');
  } else {
    console.log(`✗ Public URL returned ${r.status} — bucket may not have "Public access" enabled`);
    console.log('  → Enable in Cloudflare Dashboard → R2 → bucket → Settings → Public access → "Allow access"');
  }
} catch (e) {
  console.log('✗ Public URL fetch error:', e.message);
}

console.log('→ Cleanup…');
await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
console.log('✓ Done — R2 is ready');
