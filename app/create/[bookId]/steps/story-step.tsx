'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Sparkles, Loader2 } from 'lucide-react';
import type { DbBook } from '../wizard-client';

interface Props {
  book: DbBook;
  onRefresh: () => Promise<void>;
  onLoading: (v: boolean) => void;
}

export function StoryStep({ book, onRefresh, onLoading }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<string>('');

  const pagesSorted = [...book.pages].sort((a, b) => a.page_number - b.page_number);
  const pagesWithRaw = pagesSorted.filter((p) => p.raw_text.trim());
  const lang = book.primary_language;

  async function generateVisualBible() {
    if (!pagesWithRaw[0]) return;
    onLoading(true);
    setError(null);
    const res = await fetch('/api/generate/visual-bible', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        firstPageText: pagesWithRaw[0].raw_text,
        targetAge: book.target_age,
        coverStyle: book.cover_style,
        bookId: book.id,
      }),
    });
    if (!res.ok) setError('Visual Bible generation failed');
    await onRefresh();
    onLoading(false);
  }

  async function generateAllStories() {
    if (!pagesWithRaw.length) return;
    onLoading(true);
    setError(null);
    try {
      for (const page of pagesWithRaw) {
        setProgress(`Page ${page.page_number}/${pagesWithRaw.length}…`);
        const res = await fetch('/api/generate/story', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            rawText: page.raw_text,
            notes: page.notes ?? undefined,
            targetAge: book.target_age,
            language: lang,
            coverStyle: book.cover_style,
            bookId: book.id,
            pageId: page.id,
          }),
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          setError(`Page ${page.page_number}: ${body.error ?? res.statusText} ${body.details ?? ''}`.trim());
          break;
        }
      }
      setProgress('');
      await onRefresh();
    } finally {
      onLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold mb-1">Story generation</h2>
        <p className="text-muted-foreground">Transform raw text into engaging child-appropriate narration using Gemini.</p>
      </div>

      {pagesWithRaw.length === 0 ? (
        <p className="text-muted-foreground">Add pages with raw text first.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={generateVisualBible} variant="outline" className="gap-2">
              <Sparkles className="h-4 w-4" />
              {book.visual_bible ? 'Regenerate Visual Bible' : 'Generate Visual Bible'}
            </Button>
            <Button onClick={generateAllStories} className="gap-2">
              <Sparkles className="h-4 w-4" />
              Generate {pagesWithRaw.length} page{pagesWithRaw.length > 1 ? 's' : ''}
            </Button>
            {progress && (
              <span className="flex items-center gap-1 text-sm text-muted-foreground">
                <Loader2 className="h-3 w-3 animate-spin" /> {progress}
              </span>
            )}
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="space-y-4">
            {pagesSorted.map((p) => {
              const story = p.story_data?.[lang];
              return (
                <Card key={p.id}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-lg flex items-center justify-between">
                      <span>Page {p.page_number}</span>
                      {story?.mood && <span className="text-xs font-normal text-muted-foreground capitalize">Mood: {story.mood}</span>}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">Your input</div>
                      <div className="text-sm italic text-muted-foreground">{p.raw_text || '(empty)'}</div>
                    </div>
                    {story?.storyTextDisplay && (
                      <div>
                        <div className="text-xs text-muted-foreground mb-1">Generated story</div>
                        <div className="p-3 bg-muted/40 rounded-md whitespace-pre-wrap text-sm">
                          {story.storyTextDisplay}
                        </div>
                      </div>
                    )}
                    {story?.imageDescription && (
                      <div>
                        <div className="text-xs text-muted-foreground mb-1">Image description</div>
                        <div className="text-sm text-muted-foreground">{story.imageDescription}</div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
