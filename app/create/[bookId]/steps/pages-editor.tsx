'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Plus, Trash2, Save } from 'lucide-react';
import type { DbBook } from '../wizard-client';

interface LocalPage {
  id?: string;
  pageNumber: number;
  rawText: string;
  notes: string;
}

export function PagesEditor({ book, onSaved }: { book: DbBook; onSaved: () => Promise<void> }) {
  const [pages, setPages] = useState<LocalPage[]>(() =>
    book.pages.length > 0
      ? [...book.pages]
          .sort((a, b) => a.page_number - b.page_number)
          .map((p) => ({ id: p.id, pageNumber: p.page_number, rawText: p.raw_text ?? '', notes: p.notes ?? '' }))
      : [{ pageNumber: 1, rawText: '', notes: '' }]
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function update(i: number, field: keyof LocalPage, value: string) {
    setPages((prev) => prev.map((p, idx) => (idx === i ? { ...p, [field]: value } : p)));
  }

  function addPage() {
    setPages((prev) => [...prev, { pageNumber: prev.length + 1, rawText: '', notes: '' }]);
  }

  function removePage(i: number) {
    if (pages.length === 1) return;
    setPages((prev) => prev.filter((_, idx) => idx !== i).map((p, idx) => ({ ...p, pageNumber: idx + 1 })));
  }

  async function save() {
    setSaving(true);
    setError(null);
    const res = await fetch(`/api/books/${book.id}/pages`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pages: pages.map((p) => ({
          pageNumber: p.pageNumber,
          rawText: p.rawText,
          notes: p.notes || null,
        })),
      }),
    });
    if (!res.ok) {
      setError('Could not save pages');
      setSaving(false);
      return;
    }
    await onSaved();
    setSaving(false);
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold mb-1">Pages</h2>
        <p className="text-muted-foreground">Write the raw content. The AI will transform it into child-appropriate story text later.</p>
      </div>

      {pages.map((page, i) => (
        <Card key={i}>
          <CardHeader className="pb-3 flex-row items-center justify-between">
            <CardTitle className="text-lg">Page {page.pageNumber}</CardTitle>
            {pages.length > 1 && (
              <Button variant="ghost" size="icon" onClick={() => removePage(i)}
                className="text-destructive hover:bg-destructive/10">
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor={`t-${i}`}>Your text</Label>
              <Textarea id={`t-${i}`} className="min-h-[100px]"
                placeholder="Once upon a time…"
                value={page.rawText}
                onChange={(e) => update(i, 'rawText', e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`n-${i}`}>Notes (optional)</Label>
              <Input id={`n-${i}`}
                placeholder="Mood, characters present, action…"
                value={page.notes}
                onChange={(e) => update(i, 'notes', e.target.value)} />
            </div>
          </CardContent>
        </Card>
      ))}

      <Button variant="outline" className="w-full gap-2" onClick={addPage}>
        <Plus className="h-4 w-4" /> Add page
      </Button>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex justify-end">
        <Button onClick={save} disabled={saving} className="gap-2">
          <Save className="h-4 w-4" />
          {saving ? 'Saving…' : 'Save pages'}
        </Button>
      </div>
    </div>
  );
}
