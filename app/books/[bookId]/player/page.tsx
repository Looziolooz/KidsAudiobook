import { redirect } from 'next/navigation';
import { createClient } from '@/lib/db/supabase-server';
import { SyncedPlayer } from '@/components/Player/SyncedPlayer';
import type { AudioTimestamp, Language } from '@/types';

export const dynamic = 'force-dynamic';

interface PlayerPage {
  pageNumber: number;
  imageUrl: string | null;
  audioUrl: string | null;
  storyTextDisplay: string;
  timestamps: AudioTimestamp[];
}

export default async function PlayerPage({ params }: { params: { bookId: string } }) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: book } = await supabase
    .from('books')
    .select('*, pages(*)')
    .eq('id', params.bookId)
    .single();

  if (!book) redirect('/dashboard');

  const lang = book.primary_language as Language;
  const availableLanguages = (book.languages ?? [lang]) as Language[];

  const pages: PlayerPage[] = ((book.pages ?? []) as Array<{
    page_number: number;
    image_url: string | null;
    audio_urls: Record<string, string> | null;
    audio_timestamps: Record<string, AudioTimestamp[]> | null;
    story_data: Record<string, { storyTextDisplay?: string }> | null;
    raw_text: string | null;
  }>)
    .sort((a, b) => a.page_number - b.page_number)
    .map((p) => ({
      pageNumber: p.page_number,
      imageUrl: p.image_url,
      audioUrl: p.audio_urls?.[lang] ?? null,
      storyTextDisplay:
        p.story_data?.[lang]?.storyTextDisplay || p.raw_text || '',
      timestamps: p.audio_timestamps?.[lang] ?? [],
    }));

  return (
    <SyncedPlayer
      bookId={book.id}
      bookTitle={book.title}
      author={book.author}
      coverUrl={book.cover_url ?? null}
      initialLanguage={lang}
      availableLanguages={availableLanguages}
      pages={pages}
    />
  );
}
