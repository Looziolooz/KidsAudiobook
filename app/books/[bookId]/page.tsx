import Link from 'next/link';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Play, Pencil, Download } from 'lucide-react';
import { createClient } from '@/lib/db/supabase-server';
import { LANGUAGE_LABELS, TARGET_AGE_LABELS, type Language } from '@/types';

export const dynamic = 'force-dynamic';

interface BookPage {
  id: string;
  page_number: number;
  image_url: string | null;
  story_data: Record<string, { storyTextDisplay?: string }> | null;
  raw_text: string | null;
}

export default async function BookOverview({ params }: { params: { bookId: string } }) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: book } = await supabase
    .from('books')
    .select('*, pages(*), exports(*)')
    .eq('id', params.bookId)
    .single();

  if (!book) redirect('/dashboard');

  const pages = ((book.pages ?? []) as BookPage[]).sort((a, b) => a.page_number - b.page_number);
  const lang = book.primary_language as Language;
  const readyExports = (book.exports ?? []).filter(
    (e: { status: string; url: string | null }) => e.status === 'ready' && e.url
  );

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/dashboard"><Button variant="ghost" size="sm">← Dashboard</Button></Link>
          <div className="flex gap-2">
            <Link href={`/create/${book.id}`}>
              <Button variant="outline" size="sm" className="gap-2"><Pencil className="h-4 w-4" /> Edit</Button>
            </Link>
            <Link href={`/books/${book.id}/player`}>
              <Button size="sm" className="gap-2"><Play className="h-4 w-4" /> Open player</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="grid md:grid-cols-[280px_1fr] gap-8">
          <div>
            <div className="relative aspect-[2/3] rounded-lg overflow-hidden bg-muted mb-4">
              {book.cover_url ? (
                <Image src={book.cover_url} alt="cover" fill className="object-cover" unoptimized />
              ) : (
                <div className="flex items-center justify-center h-full text-muted-foreground text-sm">No cover</div>
              )}
            </div>
            <h1 className="text-2xl font-bold">{book.title}</h1>
            <p className="text-muted-foreground">by {book.author}</p>
            <div className="mt-3 space-y-1 text-sm">
              <div>Age: <span className="font-medium">{TARGET_AGE_LABELS[book.target_age as keyof typeof TARGET_AGE_LABELS]}</span></div>
              <div>Language: <span className="font-medium">{LANGUAGE_LABELS[lang]}</span></div>
              <div>Pages: <span className="font-medium">{pages.length}</span></div>
              <div>Status: <span className="font-medium capitalize">{book.status}</span></div>
            </div>

            {readyExports.length > 0 && (
              <div className="mt-6">
                <h3 className="font-semibold mb-2 text-sm">Downloads</h3>
                <div className="space-y-2">
                  {readyExports.map((e: { id: string; type: string; url: string }) => (
                    <a key={e.id} href={e.url} target="_blank" rel="noopener noreferrer"
                      className="block">
                      <Button variant="outline" size="sm" className="w-full justify-between">
                        <span className="text-xs">{e.type}</span>
                        <Download className="h-3 w-3" />
                      </Button>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div>
            <h2 className="text-xl font-semibold mb-4">Pages</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              {pages.map((p) => (
                <Card key={p.id}>
                  <CardContent className="p-3">
                    <div className="relative aspect-[3/4] rounded overflow-hidden bg-muted mb-2">
                      {p.image_url ? (
                        <Image src={p.image_url} alt={`page ${p.page_number}`} fill className="object-cover" unoptimized />
                      ) : null}
                    </div>
                    <div className="text-xs text-muted-foreground mb-1">Page {p.page_number}</div>
                    <div className="text-sm line-clamp-3">
                      {p.story_data?.[lang]?.storyTextDisplay || p.raw_text || '(no content)'}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
