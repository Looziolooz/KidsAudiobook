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

export const maxDuration = 600;

export async function POST(request: NextRequest) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const rl = rateLimit(`images:${user.id}`, 15, 60_000);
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

  const results: Array<{ pageId: string; imageUrl: string; success: boolean; error?: string }> = [];
  const failedPages: string[] = [];

  try {
    for (let i = 0; i < pagesToProcess.length; i++) {
      const page = pagesToProcess[i];
      const storyData = page.story_data as Record<string, { imageDescription?: string }> | null;
      const sceneDescription =
        page.image_prompt ||
        storyData?.[book.primary_language]?.imageDescription ||
        page.raw_text ||
        'A friendly child-appropriate scene';

      console.log(`[generate/images] Processing page ${i + 1}/${pagesToProcess.length} (page #${page.page_number})`);

      try {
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

        results.push({ pageId: page.id, imageUrl: img.url, success: true });
        console.log(`[generate/images] Page ${page.page_number} completed successfully`);
      } catch (pageError) {
        const errorMsg = pageError instanceof Error ? pageError.message : 'Unknown error';
        console.error(`[generate/images] Page ${page.page_number} failed:`, pageError);
        results.push({ pageId: page.id, imageUrl: '', success: false, error: errorMsg });
        failedPages.push(page.id);
      }

      if (i < pagesToProcess.length - 1) {
        const delay = 5000 + Math.random() * 3000;
        console.log(`[generate/images] Waiting ${Math.round(delay / 1000)}s before next image...`);
        await new Promise((r) => setTimeout(r, delay));
      }
    }

    await supabase
      .from('books')
      .update({ 
        status: failedPages.length > 0 ? 'partial' : 'complete',
        error_message: failedPages.length > 0 ? `Failed pages: ${failedPages.length}` : null
      })
      .eq('id', book.id);

    let coverUrl: string | undefined;
    if (body.generateCover) {
      await new Promise((r) => setTimeout(r, 8000));
      try {
        const cover = await generateBookCover({
          bookId: book.id,
          title: book.title,
          visualBible,
          targetAge,
          coverStyle,
        });
        coverUrl = cover.url;
        await supabase.from('books').update({ cover_url: cover.url }).eq('id', book.id);
      } catch (coverError) {
        console.error('[generate/images] Cover generation failed:', coverError);
      }
    }

    return NextResponse.json({ 
      success: failedPages.length === 0, 
      partialSuccess: failedPages.length > 0 && failedPages.length < pagesToProcess.length,
      completedCount: results.filter(r => r.success).length,
      failedCount: failedPages.length,
      results, 
      coverUrl 
    });
  } catch (error) {
    console.error('[generate/images] fatal error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    const isDev = process.env.NODE_ENV !== 'production';
    
    await supabase
      .from('books')
      .update({ status: 'error', error_message: message })
      .eq('id', book.id);

    return NextResponse.json(
      { error: 'Image generation failed', details: isDev ? message : undefined },
      { status: 502 }
    );
  }
}
