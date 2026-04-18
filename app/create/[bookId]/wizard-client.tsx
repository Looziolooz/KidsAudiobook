'use client';

import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Loader2, Sparkles, Image as ImageIcon, Mic, Download, BookOpen, Play, Palette } from 'lucide-react';
import type { AudioTimestamp, CoverStyle, Language, TargetAge } from '@/types';
import { LANGUAGE_LABELS } from '@/types';
import { PagesEditor } from './steps/pages-editor';
import { StoryStep } from './steps/story-step';
import { VisualBibleStep } from './steps/visual-bible-step';
import { ImagesStep } from './steps/images-step';
import { AudioStep } from './steps/audio-step';
import { ExportStep } from './steps/export-step';

export interface DbPage {
  id: string;
  book_id: string;
  page_number: number;
  raw_text: string;
  notes: string | null;
  story_data: Record<string, { storyTextDisplay?: string; storyText?: string; imageDescription?: string; mood?: string; characterVoices?: Array<{ character: string; voiceType: string }>; }> | null;
  image_prompt: string | null;
  image_url: string | null;
  audio_urls: Record<string, string> | null;
  audio_timestamps: Record<string, AudioTimestamp[]> | null;
  mood: string | null;
}

export interface DbBook {
  id: string;
  title: string;
  author: string;
  target_age: TargetAge;
  primary_language: Language;
  languages: Language[];
  cover_style: CoverStyle;
  narrator_gender: string;
  cover_url: string | null;
  visual_bible: unknown;
  status: string;
  pages: DbPage[];
  exports: Array<{ id: string; type: string; language: string | null; url: string | null; status: string }>;
}

type Step = 'pages' | 'story' | 'bible' | 'images' | 'audio' | 'export';

const STEPS: Array<{ id: Step; label: string; icon: React.ReactNode }> = [
  { id: 'pages',  label: 'Pages',         icon: <BookOpen className="h-4 w-4" /> },
  { id: 'story',  label: 'Story',         icon: <Sparkles className="h-4 w-4" /> },
  { id: 'bible',  label: 'Visual Bible',  icon: <Palette className="h-4 w-4" /> },
  { id: 'images', label: 'Images',        icon: <ImageIcon className="h-4 w-4" /> },
  { id: 'audio',  label: 'Audio',         icon: <Mic className="h-4 w-4" /> },
  { id: 'export', label: 'Export',        icon: <Download className="h-4 w-4" /> },
];

export function BookWizardClient({ initialBook }: { initialBook: DbBook }) {
  const router = useRouter();
  const [book, setBook] = useState<DbBook>(initialBook);
  const [step, setStep] = useState<Step>('pages');
  const [globalLoading, setGlobalLoading] = useState(false);

  const refreshBook = useCallback(async () => {
    const res = await fetch(`/api/books/${book.id}`, { cache: 'no-store' });
    if (res.ok) {
      const { book: fresh } = await res.json();
      setBook(fresh);
    }
  }, [book.id]);

  const completeness = useMemo(() => {
    const pages = book.pages ?? [];
    const hasPages = pages.length > 0 && pages.every((p) => p.raw_text.trim());
    const hasStory = pages.length > 0 && pages.every((p) => p.story_data?.[book.primary_language]);
    const hasBible = !!book.visual_bible;
    const hasImages = pages.length > 0 && pages.every((p) => p.image_url);
    const hasAudio = pages.length > 0 && pages.every((p) => p.audio_urls?.[book.primary_language]);
    return { hasPages, hasStory, hasBible, hasImages, hasAudio };
  }, [book]);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b sticky top-0 bg-background/95 backdrop-blur z-40">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/dashboard">
              <Button variant="ghost" size="sm">← Dashboard</Button>
            </Link>
            <div className="h-6 w-px bg-border" />
            <div>
              <h1 className="font-semibold leading-tight">{book.title}</h1>
              <p className="text-xs text-muted-foreground">by {book.author} · {LANGUAGE_LABELS[book.primary_language]}</p>
            </div>
          </div>
          <Link href={`/books/${book.id}/player`}>
            <Button variant="outline" size="sm" className="gap-2">
              <Play className="h-4 w-4" /> Player
            </Button>
          </Link>
        </div>
      </header>

      <div className="container mx-auto px-4 py-6">
        <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
          {STEPS.map((s) => {
            const isActive = step === s.id;
            const done =
              (s.id === 'pages' && completeness.hasPages) ||
              (s.id === 'story' && completeness.hasStory) ||
              (s.id === 'bible' && completeness.hasBible) ||
              (s.id === 'images' && completeness.hasImages) ||
              (s.id === 'audio' && completeness.hasAudio);
            return (
              <button
                key={s.id}
                onClick={() => setStep(s.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg border whitespace-nowrap transition-colors ${
                  isActive
                    ? 'border-primary bg-primary text-primary-foreground'
                    : done
                      ? 'border-green-600/40 bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-300'
                      : 'border-muted hover:border-muted-foreground/50'
                }`}
              >
                {s.icon}
                <span className="text-sm font-medium">{s.label}</span>
                {done && !isActive && <span className="text-xs">✓</span>}
              </button>
            );
          })}
        </div>

        <Card className="p-6 md:p-8">
          {globalLoading && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
              <Loader2 className="h-4 w-4 animate-spin" /> Working…
            </div>
          )}
          {step === 'pages' && (
            <PagesEditor book={book} onSaved={refreshBook} />
          )}
          {step === 'story' && (
            <StoryStep book={book} onRefresh={refreshBook} onLoading={setGlobalLoading} />
          )}
          {step === 'bible' && (
            <VisualBibleStep book={book} onRefresh={refreshBook} onLoading={setGlobalLoading} />
          )}
          {step === 'images' && (
            <ImagesStep book={book} onRefresh={refreshBook} onLoading={setGlobalLoading} />
          )}
          {step === 'audio' && (
            <AudioStep book={book} onRefresh={refreshBook} onLoading={setGlobalLoading} />
          )}
          {step === 'export' && (
            <ExportStep book={book} onRefresh={refreshBook} onLoading={setGlobalLoading} router={router} />
          )}
        </Card>
      </div>
    </div>
  );
}
