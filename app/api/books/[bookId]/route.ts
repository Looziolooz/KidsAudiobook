import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient, requireUser } from '@/lib/db/supabase-server';

const updateSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  author: z.string().min(1).max(100).optional(),
  targetAge: z.enum(['3-5', '5-7', '7-9', '9-12']).optional(),
  primaryLanguage: z.enum(['en', 'sv', 'de', 'es', 'fr', 'it']).optional(),
  languages: z.array(z.enum(['en', 'sv', 'de', 'es', 'fr', 'it'])).min(1).max(6).optional(),
  coverStyle: z.enum(['watercolor', 'cartoon', 'storybook', 'manga']).optional(),
  narratorGender: z.enum(['female', 'male', 'child_female', 'child_male']).optional(),
  visualBible: z.any().optional(),
  status: z.enum(['draft', 'generating', 'complete', 'error']).optional(),
});

export async function GET(_req: NextRequest, { params }: { params: { bookId: string } }) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const supabase = createClient();
  const { data, error } = await supabase
    .from('books')
    .select('*, pages(*), exports(*)')
    .eq('id', params.bookId)
    .single();

  if (error || !data) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ book: data });
}

export async function PATCH(request: NextRequest, { params }: { params: { bookId: string } }) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body: z.infer<typeof updateSchema>;
  try {
    body = updateSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
  }

  const patch: Record<string, unknown> = {};
  if (body.title !== undefined) patch.title = body.title;
  if (body.author !== undefined) patch.author = body.author;
  if (body.targetAge !== undefined) patch.target_age = body.targetAge;
  if (body.primaryLanguage !== undefined) patch.primary_language = body.primaryLanguage;
  if (body.languages !== undefined) patch.languages = body.languages;
  if (body.coverStyle !== undefined) patch.cover_style = body.coverStyle;
  if (body.narratorGender !== undefined) patch.narrator_gender = body.narratorGender;
  if (body.visualBible !== undefined) patch.visual_bible = body.visualBible;
  if (body.status !== undefined) patch.status = body.status;

  const supabase = createClient();
  const { data, error } = await supabase
    .from('books')
    .update(patch)
    .eq('id', params.bookId)
    .select()
    .single();

  if (error || !data) return NextResponse.json({ error: 'Update failed' }, { status: 400 });
  return NextResponse.json({ book: data });
}

export async function DELETE(_req: NextRequest, { params }: { params: { bookId: string } }) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const supabase = createClient();
  const { error } = await supabase.from('books').delete().eq('id', params.bookId);
  if (error) return NextResponse.json({ error: 'Delete failed' }, { status: 500 });
  return NextResponse.json({ success: true });
}
