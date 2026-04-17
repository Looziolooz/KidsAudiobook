'use client';

import { useState } from 'react';
import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Download, Loader2, Sparkles } from 'lucide-react';
import { LANGUAGE_LABELS, type Language } from '@/types';
import type { DbBook } from '../wizard-client';

interface Props {
  book: DbBook;
  onRefresh: () => Promise<void>;
  onLoading: (v: boolean) => void;
  router: AppRouterInstance;
}

const PDF_FORMATS = [
  { id: 'pdf_small', label: 'Small 6×9"' },
  { id: 'pdf_medium', label: 'Medium 8.5×8.5" (KDP)' },
  { id: 'pdf_large', label: 'Large 8.5×11"' },
] as const;

const VIDEO_FORMATS = [
  { id: 'video_youtube', label: 'YouTube 1080p' },
  { id: 'video_tiktok', label: 'TikTok / Reels' },
  { id: 'video_instagram', label: 'Instagram Square' },
] as const;

export function ExportStep({ book, onRefresh, onLoading }: Props) {
  const [language, setLanguage] = useState<Language>(book.primary_language);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(endpoint: string, payload: Record<string, unknown>, label: string) {
    setBusy(label);
    setError(null);
    onLoading(true);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? `${label} failed`);
        return;
      }
      await onRefresh();
    } finally {
      setBusy(null);
      onLoading(false);
    }
  }

  const existingExports = book.exports ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold mb-1">Export</h2>
        <p className="text-muted-foreground">PDF (Amazon KDP), EPUB 3 with audio sync, MP4 video, and social kit.</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground mr-2">Language:</span>
        {book.languages.map((l) => (
          <Button key={l} size="sm" variant={l === language ? 'default' : 'outline'} onClick={() => setLanguage(l)}>
            {LANGUAGE_LABELS[l]}
          </Button>
        ))}
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardContent className="p-5 space-y-3">
            <h3 className="font-semibold">PDF for Amazon KDP</h3>
            {PDF_FORMATS.map((f) => (
              <Button key={f.id} variant="outline" className="w-full justify-between"
                disabled={busy !== null}
                onClick={() => run('/api/export/pdf', { bookId: book.id, language, format: f.id }, `PDF ${f.label}`)}>
                <span>{f.label}</span>
                {busy === `PDF ${f.label}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              </Button>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 space-y-3">
            <h3 className="font-semibold">EPUB 3 Audiobook</h3>
            <p className="text-sm text-muted-foreground">Read-along with audio sync.</p>
            <Button className="w-full justify-between" variant="outline"
              disabled={busy !== null}
              onClick={() => run('/api/export/epub', { bookId: book.id, language }, 'EPUB')}>
              <span>Generate EPUB</span>
              {busy === 'EPUB' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 space-y-3">
            <h3 className="font-semibold">Video</h3>
            <p className="text-xs text-muted-foreground">Requires ffmpeg (Node runtime, not Edge/Vercel free).</p>
            {VIDEO_FORMATS.map((f) => (
              <Button key={f.id} variant="outline" className="w-full justify-between"
                disabled={busy !== null}
                onClick={() => run('/api/export/video', { bookId: book.id, language, format: f.id }, `Video ${f.label}`)}>
                <span>{f.label}</span>
                {busy === `Video ${f.label}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              </Button>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 space-y-3">
            <h3 className="font-semibold">Social kit</h3>
            <p className="text-sm text-muted-foreground">Instagram, Facebook, TikTok, YouTube, LinkedIn, X.</p>
            <Button className="w-full justify-between" variant="outline"
              disabled={busy !== null}
              onClick={() => run('/api/generate/social', { bookId: book.id }, 'Social')}>
              <span>Generate social kit</span>
              {busy === 'Social' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            </Button>
          </CardContent>
        </Card>
      </div>

      {existingExports.length > 0 && (
        <div>
          <h3 className="font-semibold mb-3">Available downloads</h3>
          <div className="space-y-2">
            {existingExports
              .filter((e) => e.status === 'ready' && e.url)
              .map((e) => (
                <Card key={e.id}>
                  <CardContent className="p-3 flex items-center justify-between">
                    <div>
                      <div className="font-medium text-sm">{e.type}</div>
                      <div className="text-xs text-muted-foreground">
                        {e.language ? LANGUAGE_LABELS[e.language as Language] : ''}
                      </div>
                    </div>
                    <a href={e.url!} download target="_blank" rel="noopener noreferrer">
                      <Button variant="outline" size="sm" className="gap-2">
                        <Download className="h-4 w-4" /> Download
                      </Button>
                    </a>
                  </CardContent>
                </Card>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
