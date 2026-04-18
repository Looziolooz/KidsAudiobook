'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Mic, Loader2 } from 'lucide-react';
import { LANGUAGE_LABELS, type Language } from '@/types';
import type { DbBook } from '../wizard-client';

interface Props {
  book: DbBook;
  onRefresh: () => Promise<void>;
  onLoading: (v: boolean) => void;
}

export function AudioStep({ book, onRefresh, onLoading }: Props) {
  const [language, setLanguage] = useState<Language>(book.primary_language);
  const [error, setError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);

  const pages = [...book.pages].sort((a, b) => a.page_number - b.page_number);
  const pagesWithStory = pages.filter((p) => p.story_data?.[language] || p.story_data?.[book.primary_language]);
  const missingAudio = pagesWithStory.filter((p) => !p.audio_urls?.[language]).length;

  async function generate(opts: { all?: boolean; pageIds?: string[] }) {
    setGenerating(true);
    onLoading(true);
    setError(null);
    const res = await fetch('/api/generate/audio', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bookId: book.id,
        language,
        generateAll: opts.all,
        pageIds: opts.pageIds,
      }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(`${body.error ?? 'Audio generation failed'} ${body.details ?? ''}`.trim());
    }
    await onRefresh();
    setGenerating(false);
    onLoading(false);
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold mb-1">Narration</h2>
        <p className="text-muted-foreground">Multilingual TTS via Microsoft Edge voices. Free, high quality.</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground mr-2">Language:</span>
        {book.languages.map((l) => (
          <Button key={l} size="sm" variant={l === language ? 'default' : 'outline'} onClick={() => setLanguage(l)}>
            {LANGUAGE_LABELS[l]}
          </Button>
        ))}
      </div>

      {pagesWithStory.length === 0 ? (
        <p className="text-muted-foreground">Generate story text first.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={() => generate({ all: false })} disabled={generating} className="gap-2">
              <Mic className="h-4 w-4" /> Generate missing ({missingAudio})
            </Button>
            <Button variant="outline" onClick={() => generate({ all: true })} disabled={generating}>
              Regenerate all ({language.toUpperCase()})
            </Button>
            {generating && (
              <span className="flex items-center gap-1 text-sm text-muted-foreground">
                <Loader2 className="h-3 w-3 animate-spin" /> Generating…
              </span>
            )}
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="space-y-3">
            {pages.map((p) => {
              const url = p.audio_urls?.[language];
              return (
                <Card key={p.id}>
                  <CardContent className="p-3 flex items-center gap-4">
                    <div className="font-medium w-20 shrink-0">Page {p.page_number}</div>
                    <div className="flex-1">
                      {url ? (
                        <audio controls src={url} className="w-full h-10" />
                      ) : (
                        <div className="text-sm text-muted-foreground italic">No audio yet</div>
                      )}
                    </div>
                    <Button size="sm" variant="ghost" disabled={generating}
                      onClick={() => generate({ pageIds: [p.id] })}>
                      {url ? 'Redo' : 'Generate'}
                    </Button>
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
