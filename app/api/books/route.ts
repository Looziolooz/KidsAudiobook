import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient, requireUser } from '@/lib/db/supabase-server';

const createSchema = z.object({
  title: z.string().min(1).max(200),
  author: z.string().min(1).max(100),
  targetAge: z.enum(['3-5', '5-7', '7-9', '9-12']),
  primaryLanguage: z.enum(['en', 'sv', 'de', 'es', 'fr', 'it']),
  languages: z.array(z.enum(['en', 'sv', 'de', 'es', 'fr', 'it'])).min(1).max(6),
  coverStyle: z.enum(['watercolor', 'cartoon', 'storybook', 'manga']),
  narratorGender: z.enum(['female', 'male', 'child_female', 'child_male']),
});

export async function GET() {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const supabase = createClient();
  const { data, error } = await supabase
    .from('books')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) return NextResponse.json({ error: 'DB error' }, { status: 500 });
  return NextResponse.json({ books: data ?? [] });
}

export async function POST(request: NextRequest) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body: z.infer<typeof createSchema>;
  try {
    body = createSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from('books')
    .insert({
      user_id: user.id,
      title: body.title,
      author: body.author,
      target_age: body.targetAge,
      primary_language: body.primaryLanguage,
      languages: body.languages,
      cover_style: body.coverStyle,
      narrator_gender: body.narratorGender,
      status: 'draft',
    })
    .select()
    .single();

  if (error || !data) {
    console.error('[books] create error:', error);
    return NextResponse.json({ error: 'Could not create book' }, { status: 500 });
  }
  return NextResponse.json({ book: data });
}
