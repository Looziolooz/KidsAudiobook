import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient, requireUser } from '@/lib/db/supabase-server';
import { generateKDPPdf } from '@/lib/export/pdf-book';
import { uploadToR2 } from '@/lib/media/r2-storage';
import { rateLimit } from '@/lib/utils/rate-limit';
import { TIMEOUTS } from '@/lib/utils/retry';
import type { Language, TargetAge } from '@/types';

const requestSchema = z.object({
  bookId: z.string().uuid(),
  language: z.enum(['en', 'sv', 'de', 'es', 'fr', 'it']),
  format: z.enum(['pdf_small', 'pdf_medium', 'pdf_large']),
});

export const maxDuration = 300;

export async function POST(request: NextRequest) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const rl = rateLimit(`pdf:${user.id}`, 10, 300_000);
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
    .insert({ book_id: book.id, type: body.format, language: body.language, status: 'generating' })
    .select()
    .single();

  try {
    const sortedPages = (book.pages ?? []).sort(
      (a: { page_number: number }, b: { page_number: number }) => a.page_number - b.page_number
    );
    const pdfBuffer = await Promise.race([
      generateKDPPdf({
        title: book.title,
        author: book.author,
        targetAge: book.target_age as TargetAge,
        coverUrl: book.cover_url ?? null,
        language: body.language as Language,
        format: body.format,
        pages: sortedPages.map((p: {
          page_number: number;
          image_url: string | null;
          story_data: Record<string, { storyTextDisplay?: string }> | null;
          raw_text: string | null;
        }) => ({
          pageNumber: p.page_number,
          imageUrl: p.image_url,
          storyTextDisplay:
            p.story_data?.[body.language]?.storyTextDisplay ||
            p.story_data?.[book.primary_language]?.storyTextDisplay ||
            p.raw_text ||
            '',
        })),
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('PDF timeout')), TIMEOUTS.pdf_export * 3)
      ),
    ]);

    const r2Key = `books/${book.id}/exports/${body.format}_${body.language}.pdf`;
    const url = await uploadToR2(r2Key, pdfBuffer, 'application/pdf');

    if (exportJob) {
      await supabase
        .from('exports')
        .update({ status: 'ready', url, size_bytes: pdfBuffer.length })
        .eq('id', exportJob.id);
    }

    return NextResponse.json({ success: true, url, sizeBytes: pdfBuffer.length });
  } catch (error) {
    console.error('[export/pdf] error:', error);
    if (exportJob) {
      await supabase.from('exports').update({ status: 'error' }).eq('id', exportJob.id);
    }
    return NextResponse.json({ error: 'PDF export failed' }, { status: 500 });
  }
}
