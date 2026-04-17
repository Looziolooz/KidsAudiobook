import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient, requireUser } from '@/lib/db/supabase-server';

const upsertSchema = z.object({
  pages: z
    .array(
      z.object({
        id: z.string().uuid().optional(),
        pageNumber: z.number().int().min(1).max(100),
        rawText: z.string().max(5000).default(''),
        notes: z.string().max(1000).nullable().optional(),
      })
    )
    .min(1)
    .max(50),
});

export async function GET(_req: NextRequest, { params }: { params: { bookId: string } }) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const supabase = createClient();
  const { data, error } = await supabase
    .from('pages')
    .select('*')
    .eq('book_id', params.bookId)
    .order('page_number', { ascending: true });

  if (error) return NextResponse.json({ error: 'DB error' }, { status: 500 });
  return NextResponse.json({ pages: data ?? [] });
}

export async function PUT(request: NextRequest, { params }: { params: { bookId: string } }) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body: z.infer<typeof upsertSchema>;
  try {
    body = upsertSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
  }

  const supabase = createClient();

  // Ownership check via RLS happens automatically; verify book exists.
  const { data: book } = await supabase.from('books').select('id').eq('id', params.bookId).single();
  if (!book) return NextResponse.json({ error: 'Book not found' }, { status: 404 });

  const { data: existing } = await supabase.from('pages').select('id, page_number').eq('book_id', params.bookId);
  const existingByNumber = new Map((existing ?? []).map((p) => [p.page_number, p.id]));
  const incomingNumbers = new Set(body.pages.map((p) => p.pageNumber));

  const toDelete = (existing ?? []).filter((p) => !incomingNumbers.has(p.page_number)).map((p) => p.id);
  if (toDelete.length) await supabase.from('pages').delete().in('id', toDelete);

  for (const page of body.pages) {
    const existingId = existingByNumber.get(page.pageNumber);
    if (existingId) {
      await supabase
        .from('pages')
        .update({ raw_text: page.rawText, notes: page.notes ?? null })
        .eq('id', existingId);
    } else {
      await supabase.from('pages').insert({
        book_id: params.bookId,
        page_number: page.pageNumber,
        raw_text: page.rawText,
        notes: page.notes ?? null,
      });
    }
  }

  const { data: final } = await supabase
    .from('pages')
    .select('*')
    .eq('book_id', params.bookId)
    .order('page_number', { ascending: true });

  return NextResponse.json({ pages: final ?? [] });
}
