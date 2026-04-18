#!/usr/bin/env node
// Inspects a book's state in Supabase. Usage: node scripts/check-book.mjs <bookId>

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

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
const bookId = process.argv[2];
if (!bookId) {
  console.error('Usage: node scripts/check-book.mjs <bookId>');
  console.error('(find bookId in the URL when editing: /create/<bookId>)');
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

async function sb(path) {
  const r = await fetch(`${url}/rest/v1/${path}`, {
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
  });
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
  return r.json();
}

console.log(`→ Inspecting book ${bookId}…\n`);

const [book] = await sb(`books?id=eq.${bookId}&select=*`);
if (!book) {
  console.error('✗ Book not found');
  process.exit(1);
}

console.log(`📚 ${book.title} by ${book.author}`);
console.log(`   status: ${book.status}`);
console.log(`   cover_url: ${book.cover_url ?? '∅ (not set)'}`);
console.log(`   visual_bible: ${book.visual_bible ? '✓ present' : '∅ (not set)'}`);
console.log(`   error_message: ${book.error_message ?? '—'}`);
console.log(`   primary_language: ${book.primary_language}`);
console.log();

const pages = await sb(`pages?book_id=eq.${bookId}&select=*&order=page_number.asc`);
console.log(`📄 Pages: ${pages.length}`);
for (const p of pages) {
  const hasStory = p.story_data && Object.keys(p.story_data).length > 0;
  const storyLangs = hasStory ? Object.keys(p.story_data).join(',') : '—';
  const hasAudio = p.audio_urls && Object.keys(p.audio_urls).length > 0;
  const audioLangs = hasAudio ? Object.keys(p.audio_urls).join(',') : '—';
  console.log(`   #${p.page_number} (${p.id.slice(0, 8)}…)`);
  console.log(`     raw_text:    ${p.raw_text ? `✓ (${p.raw_text.length} chars)` : '∅'}`);
  console.log(`     story_data:  ${hasStory ? `✓ [${storyLangs}]` : '∅'}`);
  console.log(`     image_url:   ${p.image_url ?? '∅'}`);
  console.log(`     image_prompt:${p.image_prompt ? `✓ (${p.image_prompt.length} chars)` : '∅'}`);
  console.log(`     audio_urls:  ${hasAudio ? `✓ [${audioLangs}]` : '∅'}`);
}

console.log();
const withImages = pages.filter((p) => p.image_url).length;
console.log(`Summary: ${withImages}/${pages.length} pages have image_url saved`);

if (withImages === 0 && pages.length > 0) {
  console.log('\n⚠ No images saved. Likely causes:');
  console.log('  1. Replicate returned but R2 upload failed (check server logs)');
  console.log('  2. DB update blocked by RLS (session expired mid-generation)');
  console.log('  3. Generation never ran (check network tab for /api/generate/images response)');
}

if (withImages > 0) {
  console.log('\n✓ Images ARE saved in DB. If UI shows "No image yet":');
  console.log('  • Browser cache — hard refresh (Ctrl+Shift+R)');
  console.log('  • Or the URL is unreachable — test one in browser:');
  const sampleUrl = pages.find((p) => p.image_url)?.image_url;
  if (sampleUrl) console.log(`     ${sampleUrl}`);
}
