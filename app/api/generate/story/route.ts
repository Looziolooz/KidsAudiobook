import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { generateStory } from '@/lib/ai/story-generator';
import { TIMEOUTS } from '@/lib/utils/retry';
import { rateLimit } from '@/lib/utils/rate-limit';
import { createClient, requireUser } from '@/lib/db/supabase-server';

const requestSchema = z.object({
  rawText: z.string().min(1).max(5000),
  notes: z.string().max(1000).optional(),
  targetAge: z.enum(['3-5', '5-7', '7-9', '9-12']),
  language: z.enum(['en', 'sv', 'de', 'es', 'fr', 'it']),
  coverStyle: z.enum(['watercolor', 'cartoon', 'storybook', 'manga']),
  bookId: z.string().uuid().optional(),
  pageId: z.string().uuid().optional(),
});

export async function POST(request: NextRequest) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const rl = rateLimit(`story:${user.id}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } }
    );
  }

  let validated: z.infer<typeof requestSchema>;
  try {
    validated = requestSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  try {
    const storyData = await Promise.race([
      generateStory(validated),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('timeout')), TIMEOUTS.gemini_text)
      ),
    ]);

    if (validated.pageId) {
      const supabase = createClient();
      const { data: page } = await supabase
        .from('pages')
        .select('story_data, mood')
        .eq('id', validated.pageId)
        .single();
      const existing = (page?.story_data as Record<string, unknown> | null) ?? {};
      await supabase
        .from('pages')
        .update({
          story_data: { ...existing, [validated.language]: storyData },
          mood: storyData.mood,
          image_prompt: storyData.imageDescription,
        })
        .eq('id', validated.pageId);
    }

    return NextResponse.json({ success: true, data: storyData });
  } catch (error) {
    console.error('[story] generation error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    const isDev = process.env.NODE_ENV !== 'production';
    return NextResponse.json(
      { error: 'Failed to generate story', details: isDev ? message : undefined },
      { status: 502 }
    );
  }
}
