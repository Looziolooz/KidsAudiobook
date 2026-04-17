'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BookConfig, PageInput } from '@/types';
import { Plus, Trash2, GripVertical, ArrowLeft, ArrowRight } from 'lucide-react';

interface PageEditorProps {
  initialData?: BookConfig;
  onNext: (data: BookConfig) => void;
  onBack: (data: BookConfig) => void;
}

export function PageEditor({ initialData, onNext, onBack }: PageEditorProps) {
  const [pages, setPages] = useState<PageInput[]>(
    initialData?.pages?.length
      ? initialData.pages
      : [{ pageNumber: 1, rawText: '', notes: '' }]
  );
  const [bookConfig] = useState<BookConfig>(
    initialData ?? {
      title: '',
      author: '',
      targetAge: '5-7',
      primaryLanguage: 'en',
      languages: ['en'],
      coverStyle: 'storybook',
      narratorGender: 'female',
      pages: [],
    }
  );

  const addPage = () => {
    setPages([
      ...pages,
      { pageNumber: pages.length + 1, rawText: '', notes: '' },
    ]);
  };

  const removePage = (index: number) => {
    if (pages.length === 1) return;
    const newPages = pages.filter((_, i) => i !== index).map((p, i) => ({
      ...p,
      pageNumber: i + 1,
    }));
    setPages(newPages);
  };

  const updatePage = (index: number, field: keyof PageInput, value: string) => {
    const newPages = [...pages];
    newPages[index] = { ...newPages[index], [field]: value };
    setPages(newPages);
  };

  const handleNext = () => {
    const updatedConfig = { ...bookConfig, pages };
    onNext(updatedConfig);
  };

  const handleBack = () => {
    const updatedConfig = { ...bookConfig, pages };
    onBack(updatedConfig);
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h2 className="text-2xl font-bold">Create Your Story</h2>
        <p className="text-muted-foreground">
          Add pages with your raw text. Our AI will transform it into an engaging children&apos;s story.
        </p>
      </div>

      <div className="space-y-4">
        {pages.map((page, index) => (
          <Card key={index} className="relative">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg flex items-center gap-2">
                  <GripVertical className="h-5 w-5 text-muted-foreground" />
                  Page {page.pageNumber}
                </CardTitle>
                {pages.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removePage(index)}
                    className="text-destructive hover:text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor={`text-${index}`}>
                  Your Text <span className="text-muted-foreground">(raw ideas)</span>
                </Label>
                <Textarea
                  id={`text-${index}`}
                  placeholder="Once upon a time, in a magical forest..."
                  value={page.rawText}
                  onChange={(e) => updatePage(index, 'rawText', e.target.value)}
                  className="min-h-[120px]"
                />
                <p className="text-xs text-muted-foreground">
                  Write your ideas freely. Our AI will adapt the language for children.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor={`notes-${index}`}>
                  Notes <span className="text-muted-foreground">(optional)</span>
                </Label>
                <Input
                  id={`notes-${index}`}
                  placeholder="Mood, characters present, special actions..."
                  value={page.notes || ''}
                  onChange={(e) => updatePage(index, 'notes', e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Help the AI understand the mood and context.
                </p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Button
        type="button"
        variant="outline"
        onClick={addPage}
        className="w-full gap-2"
      >
        <Plus className="h-4 w-4" />
        Add Another Page
      </Button>

      <div className="flex justify-between pt-4 border-t">
        <Button type="button" variant="outline" onClick={handleBack} className="gap-2">
          <ArrowLeft className="h-4 w-4" />
          Back
        </Button>
        <Button type="button" onClick={handleNext} className="gap-2">
          Next: Preview Story
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
