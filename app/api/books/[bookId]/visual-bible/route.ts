import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient, requireUser } from '@/lib/db/supabase-server';

const visualBibleSchema = z.object({
  artStyle: z.string().min(10, 'Art style too short'),
  colorPalette: z.string().min(5, 'Color palette too short'),
  mainCharacters: z
    .array(
      z.object({
        name: z.string().min(1),
        description: z.string().min(15, 'Description too short — add more detail for consistency'),
        personality: z.string().min(3),
      })
    )
    .min(1, 'At least one character required'),
  setting: z.string().min(10, 'Setting too short'),
  lightingMood: z.string().min(5, 'Lighting/mood too short'),
});

export async function GET(_req: NextRequest, { params }: { params: { bookId: string } }) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const supabase = createClient();
  const { data, error } = await supabase
    .from('books')
    .select('visual_bible')
    .eq('id', params.bookId)
    .single();

  if (error || !data) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ visualBible: data.visual_bible });
}

export async function PUT(request: NextRequest, { params }: { params: { bookId: string } }) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body: z.infer<typeof visualBibleSchema>;
  try {
    body = visualBibleSchema.parse(await request.json());
  } catch (e) {
    const details = e instanceof z.ZodError ? e.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') : 'invalid';
    return NextResponse.json({ error: 'Validation failed', details }, { status: 400 });
  }

  const supabase = createClient();
  const { error } = await supabase.from('books').update({ visual_bible: body }).eq('id', params.bookId);

  if (error) return NextResponse.json({ error: 'Update failed' }, { status: 500 });
  return NextResponse.json({ visualBible: body });
}
