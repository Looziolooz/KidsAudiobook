import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { generateVisualBible } from '@/lib/ai/story-generator';
import { TIMEOUTS } from '@/lib/utils/retry';
import { rateLimit } from '@/lib/utils/rate-limit';
import { createClient, requireUser } from '@/lib/db/supabase-server';

const requestSchema = z.object({
  firstPageText: z.string().min(1).max(5000),
  targetAge: z.enum(['3-5', '5-7', '7-9', '9-12']),
  coverStyle: z.enum(['watercolor', 'cartoon', 'storybook', 'manga']),
  bookId: z.string().uuid().optional(),
});

export async function POST(request: NextRequest) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const rl = rateLimit(`visualbible:${user.id}`, 10, 60_000);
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
    const visualBible = await Promise.race([
      generateVisualBible(validated),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('timeout')), TIMEOUTS.gemini_text)
      ),
    ]);

    if (validated.bookId) {
      const supabase = createClient();
      await supabase.from('books').update({ visual_bible: visualBible }).eq('id', validated.bookId);
    }

    return NextResponse.json({ success: true, data: visualBible });
  } catch (error) {
    console.error('[visual-bible] generation error:', error);
    return NextResponse.json({ error: 'Failed to generate Visual Bible' }, { status: 502 });
  }
}
