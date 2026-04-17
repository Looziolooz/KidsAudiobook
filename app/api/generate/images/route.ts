import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient, requireUser } from '@/lib/db/supabase-server';
import { generatePageImage, generateBookCover } from '@/lib/media/replicate';
import { rateLimit } from '@/lib/utils/rate-limit';
import type { TargetAge, CoverStyle, VisualBible } from '@/types';

const requestSchema = z.object({
  bookId: z.string().uuid(),
  pageIds: z.array(z.string().uuid()).optional(),
  generateAll: z.boolean().optional().default(false),
  generateCover: z.boolean().optional().default(false),
});

export const maxDuration = 300;

export async function POST(request: NextRequest) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const rl = rateLimit(`images:${user.id}`, 5, 60_000);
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
  const coverStyle = book.cover_style as CoverStyle;
  const visualBible = book.visual_bible as VisualBible | null;

  const allPages = (book.pages ?? []).sort(
    (a: { page_number: number }, b: { page_number: number }) => a.page_number - b.page_number
  );
  const pagesToProcess = body.generateAll
    ? allPages
    : body.pageIds
      ? allPages.filter((p: { id: string }) => body.pageIds!.includes(p.id))
      : allPages.filter((p: { image_url: string | null }) => !p.image_url);

  const results: Array<{ pageId: string; imageUrl: string }> = [];

  try {
    for (const page of pagesToProcess) {
      const storyData = page.story_data as Record<string, { imageDescription?: string }> | null;
      const sceneDescription =
        page.image_prompt ||
        storyData?.[book.primary_language]?.imageDescription ||
        page.raw_text ||
        'A friendly child-appropriate scene';

      const img = await generatePageImage({
        bookId: book.id,
        pageNumber: page.page_number,
        totalPages: allPages.length,
        sceneDescription,
        visualBible,
        targetAge,
        coverStyle,
      });

      await supabase
        .from('pages')
        .update({ image_url: img.url, image_prompt: img.prompt })
        .eq('id', page.id);

      results.push({ pageId: page.id, imageUrl: img.url });
      await new Promise((r) => setTimeout(r, 800));
    }

    let coverUrl: string | undefined;
    if (body.generateCover) {
      const cover = await generateBookCover({
        bookId: book.id,
        title: book.title,
        visualBible,
        targetAge,
        coverStyle,
      });
      coverUrl = cover.url;
      await supabase.from('books').update({ cover_url: cover.url }).eq('id', book.id);
    }

    return NextResponse.json({ success: true, results, coverUrl });
  } catch (error) {
    console.error('[generate/images] error:', error);
    return NextResponse.json({ error: 'Image generation failed' }, { status: 502 });
  }
}
