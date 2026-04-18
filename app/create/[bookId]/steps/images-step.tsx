'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ImageIcon, Loader2 } from 'lucide-react';
import type { DbBook } from '../wizard-client';

interface Props {
  book: DbBook;
  onRefresh: () => Promise<void>;
  onLoading: (v: boolean) => void;
}

export function ImagesStep({ book, onRefresh, onLoading }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);

  const pages = [...book.pages].sort((a, b) => a.page_number - b.page_number);
  const pagesWithStory = pages.filter((p) => p.story_data?.[book.primary_language] || p.raw_text);

  async function generate(opts: { all?: boolean; pageIds?: string[]; cover?: boolean }) {
    setGenerating(true);
    onLoading(true);
    setError(null);
    const res = await fetch('/api/generate/images', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bookId: book.id,
        generateAll: opts.all,
        pageIds: opts.pageIds,
        generateCover: !!opts.cover,
      }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(`${body.error ?? 'Image generation failed'} ${body.details ?? ''}`.trim());
    }
    await onRefresh();
    setGenerating(false);
    onLoading(false);
  }

  const missingImages = pages.filter((p) => !p.image_url).length;
  const hasCover = !!book.cover_url;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold mb-1">Illustrations</h2>
        <p className="text-muted-foreground">Generated with Replicate Flux Schnell. ~$0.003 per image.</p>
      </div>

      {pagesWithStory.length === 0 ? (
        <p className="text-muted-foreground">Generate story text first.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={() => generate({ all: false, cover: !hasCover })} disabled={generating} className="gap-2">
              <ImageIcon className="h-4 w-4" />
              Generate missing ({missingImages}{!hasCover ? ' + cover' : ''})
            </Button>
            <Button variant="outline" disabled={generating} onClick={() => generate({ all: true, cover: true })} className="gap-2">
              Regenerate all + cover
            </Button>
            {generating && (
              <span className="flex items-center gap-1 text-sm text-muted-foreground">
                <Loader2 className="h-3 w-3 animate-spin" /> Generating…
              </span>
            )}
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {hasCover && (
              <Card>
                <CardContent className="p-2">
                  <div className="text-xs font-medium text-muted-foreground mb-2 px-1">Cover</div>
                  <div className="relative aspect-[2/3] bg-muted rounded overflow-hidden">
                    <Image src={book.cover_url!} alt="cover" fill className="object-cover" unoptimized />
                  </div>
                </CardContent>
              </Card>
            )}
            {pages.map((p) => (
              <Card key={p.id}>
                <CardContent className="p-2">
                  <div className="text-xs font-medium text-muted-foreground mb-2 px-1">Page {p.page_number}</div>
                  <div className="relative aspect-[3/4] bg-muted rounded overflow-hidden">
                    {p.image_url ? (
                      <Image src={p.image_url} alt={`page ${p.page_number}`} fill className="object-cover" unoptimized />
                    ) : (
                      <div className="flex items-center justify-center h-full text-muted-foreground text-xs">
                        No image yet
                      </div>
                    )}
                  </div>
                  <Button variant="ghost" size="sm" disabled={generating}
                    onClick={() => generate({ pageIds: [p.id] })}
                    className="w-full mt-2 text-xs">
                    {p.image_url ? 'Regenerate' : 'Generate'}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
