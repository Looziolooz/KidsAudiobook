import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient, requireUser } from '@/lib/db/supabase-server';
import { generateSocialKit } from '@/lib/media/social-kit';
import { rateLimit } from '@/lib/utils/rate-limit';

const requestSchema = z.object({
  bookId: z.string().uuid(),
});

export const maxDuration = 120;

export async function POST(request: NextRequest) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const rl = rateLimit(`social:${user.id}`, 5, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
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
    .select('id, title, cover_url, pages(image_url, page_number)')
    .eq('id', body.bookId)
    .single();

  if (!book) return NextResponse.json({ error: 'Book not found' }, { status: 404 });

  const coverImageUrl =
    book.cover_url ||
    (book.pages ?? [])
      .filter((p: { image_url: string | null }) => p.image_url)
      .sort((a: { page_number: number }, b: { page_number: number }) => a.page_number - b.page_number)[0]?.image_url;

  if (!coverImageUrl) {
    return NextResponse.json({ error: 'No cover or page image available' }, { status: 400 });
  }

  try {
    const assets = await generateSocialKit({
      bookId: book.id,
      bookTitle: book.title,
      coverImageUrl,
    });

    await supabase
      .from('social_kits')
      .insert(
        assets.map((a) => ({
          book_id: book.id,
          platform: a.platform,
          asset_urls: [a.url],
          captions: {},
          hashtags: {},
        }))
      );

    return NextResponse.json({ success: true, assets });
  } catch (error) {
    console.error('[generate/social] error:', error);
    return NextResponse.json({ error: 'Social kit generation failed' }, { status: 502 });
  }
}
