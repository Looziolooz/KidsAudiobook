import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient, requireUser } from '@/lib/db/supabase-server';
import { generatePageAudio } from '@/lib/media/edge-tts';
import { rateLimit } from '@/lib/utils/rate-limit';
import type { Language, TargetAge, VoiceType } from '@/types';

const requestSchema = z.object({
  bookId: z.string().uuid(),
  language: z.enum(['en', 'sv', 'de', 'es', 'fr', 'it']),
  pageIds: z.array(z.string().uuid()).optional(),
  generateAll: z.boolean().optional().default(false),
});

export const maxDuration = 300;

function narratorVoiceFor(gender: string | null): VoiceType {
  if (gender === 'male') return 'narrator_male';
  if (gender === 'child_female') return 'child_female';
  if (gender === 'child_male') return 'child_male';
  return 'narrator_female';
}

export async function POST(request: NextRequest) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const rl = rateLimit(`audio:${user.id}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } }
    );
  }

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

  const targetAge = book.target_age as TargetAge;
  const narratorVoice = narratorVoiceFor(book.narrator_gender);

  const allPages = (book.pages ?? []).sort(
    (a: { page_number: number }, b: { page_number: number }) => a.page_number - b.page_number
  );
  const pagesToProcess = body.generateAll
    ? allPages
    : body.pageIds
      ? allPages.filter((p: { id: string }) => body.pageIds!.includes(p.id))
      : allPages.filter((p: { audio_urls: Record<string, string> | null }) => !p.audio_urls?.[body.language]);

  const results: Array<{ pageId: string; audioUrl: string; duration: number }> = [];

  try {
    for (const page of pagesToProcess) {
      const storyData = page.story_data as
        | Record<string, { storyText?: string; characterVoices?: Array<{ character: string; voiceType: VoiceType }> }>
        | null;
      const pageStory = storyData?.[body.language] ?? storyData?.[book.primary_language];
      const storyText = pageStory?.storyText || page.raw_text || '';
      if (!storyText) continue;

      const audio = await generatePageAudio({
        bookId: book.id,
        pageNumber: page.page_number,
        storyText,
        characterVoices: pageStory?.characterVoices ?? [],
        language: body.language as Language,
        targetAge,
        narratorVoice,
      });

      const existingUrls = (page.audio_urls as Record<string, string> | null) ?? {};
      const existingStamps = (page.audio_timestamps as Record<string, unknown> | null) ?? {};

      await supabase
        .from('pages')
        .update({
          audio_urls: { ...existingUrls, [body.language]: audio.url },
          audio_timestamps: { ...existingStamps, [body.language]: audio.timestamps },
        })
        .eq('id', page.id);

      results.push({ pageId: page.id, audioUrl: audio.url, duration: audio.duration });
      await new Promise((r) => setTimeout(r, 400));
    }

    return NextResponse.json({ success: true, language: body.language, results });
  } catch (error) {
    console.error('[generate/audio] error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    const isDev = process.env.NODE_ENV !== 'production';
    return NextResponse.json(
      { error: 'Audio generation failed', details: isDev ? message : undefined },
      { status: 502 }
    );
  }
}
