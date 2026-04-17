'use client';

import { useState } from 'react';
import { BookConfig, StoryData } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Sparkles, Loader2, RefreshCw } from 'lucide-react';

interface StoryPreviewProps {
  bookConfig: BookConfig;
  onNext: (data: BookConfig) => void;
  onBack: (data: BookConfig) => void;
}

export function StoryPreview({ bookConfig, onNext, onBack }: StoryPreviewProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [stories, setStories] = useState<Record<number, StoryData>>({});
  const [error, setError] = useState<string | null>(null);

  const generateStories = async () => {
    setIsGenerating(true);
    setError(null);

    try {
      const newStories: Record<number, StoryData> = {};
      
      for (const page of bookConfig.pages) {
        const response = await fetch('/api/generate/story', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            rawText: page.rawText,
            notes: page.notes,
            targetAge: bookConfig.targetAge,
            language: bookConfig.primaryLanguage,
            coverStyle: bookConfig.coverStyle,
          }),
        });

        if (!response.ok) {
          throw new Error(`Failed to generate page ${page.pageNumber}`);
        }

        const result = await response.json();
        newStories[page.pageNumber] = result.data;
      }

      setStories(newStories);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate stories');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleNext = () => {
    const updatedConfig = { ...bookConfig, pages: bookConfig.pages.map(p => ({
      ...p,
      storyData: { [bookConfig.primaryLanguage]: stories[p.pageNumber] },
    }))};
    onNext(updatedConfig);
  };

  const hasGeneratedStories = Object.keys(stories).length > 0;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h2 className="text-2xl font-bold">Story Preview</h2>
        <p className="text-muted-foreground">
          Our AI has transformed your text into engaging children&apos;s story content.
        </p>
      </div>

      {!hasGeneratedStories ? (
        <div className="text-center py-12 space-y-6">
          <div className="p-6 bg-muted/50 rounded-lg">
            <Sparkles className="h-12 w-12 mx-auto mb-4 text-primary" />
            <h3 className="text-lg font-semibold mb-2">Ready to Generate</h3>
            <p className="text-sm text-muted-foreground mb-4">
              {bookConfig.pages.length} page(s) will be transformed into a children&apos;s story.
            </p>
            <Button onClick={generateStories} disabled={isGenerating} className="gap-2">
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Generate Stories
                </>
              )}
            </Button>
          </div>
          {error && (
            <p className="text-sm text-destructive">{error}</p>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {bookConfig.pages.map((page) => {
            const story = stories[page.pageNumber];
            if (!story) return null;

            return (
              <Card key={page.pageNumber}>
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <span>Page {page.pageNumber}</span>
                    <span className="text-sm font-normal text-muted-foreground capitalize">
                      Mood: {story.mood}
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <h4 className="text-sm font-medium text-muted-foreground mb-1">Your Input:</h4>
                    <p className="text-sm italic text-muted-foreground">{page.rawText}</p>
                  </div>
                  <div>
                    <h4 className="text-sm font-medium text-muted-foreground mb-1">Generated Story:</h4>
                    <div className="p-4 bg-muted/50 rounded-lg whitespace-pre-wrap">
                      {story.storyTextDisplay}
                    </div>
                  </div>
                  <div>
                    <h4 className="text-sm font-medium text-muted-foreground mb-1">Image Description:</h4>
                    <p className="text-sm text-muted-foreground">{story.imageDescription}</p>
                  </div>
                </CardContent>
              </Card>
            );
          })}

          <div className="flex items-center justify-between pt-4 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={generateStories}
              disabled={isGenerating}
              className="gap-2"
            >
              <RefreshCw className={`h-4 w-4 ${isGenerating ? 'animate-spin' : ''}`} />
              Regenerate
            </Button>
            <Button onClick={handleNext} className="gap-2">
              Next: Generate Images
            </Button>
          </div>
        </div>
      )}

      <div className="flex justify-start pt-4 border-t">
        <Button type="button" variant="ghost" onClick={() => onBack(bookConfig)} className="gap-2">
          Back to Pages
        </Button>
      </div>
    </div>
  );
}
