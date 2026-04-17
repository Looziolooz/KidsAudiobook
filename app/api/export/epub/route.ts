import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient, requireUser } from '@/lib/db/supabase-server';
import { generateEpub } from '@/lib/export/epub-audiobook';
import { uploadToR2 } from '@/lib/media/r2-storage';
import { rateLimit } from '@/lib/utils/rate-limit';
import type { AudioTimestamp, Language } from '@/types';

const requestSchema = z.object({
  bookId: z.string().uuid(),
  language: z.enum(['en', 'sv', 'de', 'es', 'fr', 'it']),
});

export const maxDuration = 300;

export async function POST(request: NextRequest) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const rl = rateLimit(`epub:${user.id}`, 10, 300_000);
  if (!rl.allowed) return NextResponse.json({ error: 'Too many requests' }, { status: 429 });

  let body: z.infer<typeof requestSchema>;
  try {
    body = requestSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  const supabase = createClient();
  const { data: book } = await supabase
    .from('books')
    .select('*, pages(*)')
    .eq('id', body.bookId)
    .single();

  if (!book) return NextResponse.json({ error: 'Book not found' }, { status: 404 });

  const { data: exportJob } = await supabase
    .from('exports')
    .insert({ book_id: book.id, type: 'epub', language: body.language, status: 'generating' })
    .select()
    .single();

  try {
    const sortedPages = (book.pages ?? []).sort(
      (a: { page_number: number }, b: { page_number: number }) => a.page_number - b.page_number
    );
    const buffer = await generateEpub({
      bookId: book.id,
      title: book.title,
      author: book.author,
      language: body.language as Language,
      coverUrl: book.cover_url ?? null,
      pages: sortedPages.map((p: {
        page_number: number;
        image_url: string | null;
        story_data: Record<string, { storyTextDisplay?: string }> | null;
        raw_text: string | null;
        audio_urls: Record<string, string> | null;
        audio_timestamps: Record<string, AudioTimestamp[]> | null;
      }) => ({
        pageNumber: p.page_number,
        imageUrl: p.image_url,
        storyTextDisplay:
          p.story_data?.[body.language]?.storyTextDisplay ||
          p.story_data?.[book.primary_language]?.storyTextDisplay ||
          p.raw_text ||
          '',
        audioUrl: p.audio_urls?.[body.language] ?? null,
        audioTimestamps: p.audio_timestamps?.[body.language] ?? null,
      })),
    });

    const r2Key = `books/${book.id}/exports/epub_${body.language}.epub`;
    const url = await uploadToR2(r2Key, buffer, 'application/epub+zip');

    if (exportJob) {
      await supabase
        .from('exports')
        .update({ status: 'ready', url, size_bytes: buffer.length })
        .eq('id', exportJob.id);
    }

    return NextResponse.json({ success: true, url, sizeBytes: buffer.length });
  } catch (error) {
    console.error('[export/epub] error:', error);
    if (exportJob) {
      await supabase.from('exports').update({ status: 'error' }).eq('id', exportJob.id);
    }
    return NextResponse.json({ error: 'EPUB export failed' }, { status: 500 });
  }
}
