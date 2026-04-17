import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient, requireUser } from '@/lib/db/supabase-server';
import { generateBookVideo } from '@/lib/export/video-generator';
import { rateLimit } from '@/lib/utils/rate-limit';
import type { AudioTimestamp, Language } from '@/types';

const requestSchema = z.object({
  bookId: z.string().uuid(),
  language: z.enum(['en', 'sv', 'de', 'es', 'fr', 'it']),
  format: z.enum(['video_youtube', 'video_tiktok', 'video_instagram']),
});

export const maxDuration = 600;
export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const rl = rateLimit(`video:${user.id}`, 3, 900_000);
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

  const pagesReady = (book.pages ?? [])
    .filter((p: { image_url: string | null; audio_urls: Record<string, string> | null }) =>
      p.image_url && p.audio_urls?.[body.language]
    )
    .sort((a: { page_number: number }, b: { page_number: number }) => a.page_number - b.page_number)
    .map((p: {
      image_url: string;
      audio_urls: Record<string, string>;
      audio_timestamps: Record<string, AudioTimestamp[]> | null;
    }) => {
      const stamps = p.audio_timestamps?.[body.language];
      const duration = stamps?.length ? stamps[stamps.length - 1].end : 5;
      return {
        imageUrl: p.image_url,
        audioUrl: p.audio_urls[body.language],
        audioDuration: duration,
      };
    });

  if (pagesReady.length === 0) {
    return NextResponse.json(
      { error: 'No pages with both image and audio ready' },
      { status: 400 }
    );
  }

  const { data: exportJob } = await supabase
    .from('exports')
    .insert({ book_id: book.id, type: body.format, language: body.language, status: 'generating' })
    .select()
    .single();

  try {
    const buffer = await generateBookVideo({
      bookId: book.id,
      pages: pagesReady,
      language: body.language as Language,
      format: body.format,
    });

    const url = `${process.env.R2_PUBLIC_URL}/books/${book.id}/exports/${body.format}_${body.language}.mp4`;

    if (exportJob) {
      await supabase
        .from('exports')
        .update({ status: 'ready', url, size_bytes: buffer.length })
        .eq('id', exportJob.id);
    }

    return NextResponse.json({ success: true, url, sizeBytes: buffer.length });
  } catch (error) {
    console.error('[export/video] error:', error);
    if (exportJob) {
      await supabase.from('exports').update({ status: 'error' }).eq('id', exportJob.id);
    }
    return NextResponse.json({
      error: 'Video export failed. Ensure ffmpeg is available (video export requires Node runtime with binary access).',
    }, { status: 500 });
  }
}
