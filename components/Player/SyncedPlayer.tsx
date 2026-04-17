'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight, Pause, Play as PlayIcon, Volume2 } from 'lucide-react';
import { LANGUAGE_LABELS, type AudioTimestamp, type Language } from '@/types';

interface PageData {
  pageNumber: number;
  imageUrl: string | null;
  audioUrl: string | null;
  storyTextDisplay: string;
  timestamps: AudioTimestamp[];
}

interface Props {
  bookId: string;
  bookTitle: string;
  author: string;
  coverUrl: string | null;
  initialLanguage: Language;
  availableLanguages: Language[];
  pages: PageData[];
}

export function SyncedPlayer({
  bookTitle, author, coverUrl, initialLanguage, availableLanguages, pages,
}: Props) {
  const [language, setLanguage] = useState<Language>(initialLanguage);
  const [pageIdx, setPageIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const audioRef = useRef<HTMLAudioElement>(null);

  const page = pages[pageIdx];
  const activeSegmentIdx = useMemo(() => {
    if (!page?.timestamps?.length) return -1;
    return page.timestamps.findIndex((t) => currentTime >= t.start && currentTime < t.end);
  }, [page, currentTime]);

  useEffect(() => {
    setCurrentTime(0);
    if (audioRef.current) audioRef.current.currentTime = 0;
  }, [pageIdx, language]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTime = () => setCurrentTime(audio.currentTime);
    const onEnded = () => {
      setPlaying(false);
      if (pageIdx < pages.length - 1) setPageIdx((i) => i + 1);
    };
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('ended', onEnded);
    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('ended', onEnded);
    };
  }, [pageIdx, pages.length]);

  useEffect(() => {
    if (!audioRef.current) return;
    if (playing) audioRef.current.play().catch(() => setPlaying(false));
    else audioRef.current.pause();
  }, [playing, pageIdx, page?.audioUrl]);

  function prev() { setPageIdx((i) => Math.max(0, i - 1)); setPlaying(false); }
  function next() { setPageIdx((i) => Math.min(pages.length - 1, i + 1)); setPlaying(false); }

  if (!pages.length) {
    return (
      <div className="min-h-screen flex items-center justify-center p-8">
        <div className="text-center space-y-3">
          <p className="text-muted-foreground">This book has no pages yet.</p>
          <Link href="/dashboard"><Button variant="outline">Back to dashboard</Button></Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0e0e14] text-white">
      <header className="border-b border-white/10">
        <div className="container mx-auto px-4 h-14 flex items-center justify-between">
          <Link href="/dashboard" className="text-sm opacity-75 hover:opacity-100">← Back</Link>
          <div className="text-sm font-medium truncate px-4">{bookTitle}</div>
          <div className="flex items-center gap-2">
            {availableLanguages.map((l) => (
              <button
                key={l}
                onClick={() => setLanguage(l)}
                className={`px-2 py-1 text-xs rounded ${l === language ? 'bg-white text-black' : 'opacity-70 hover:opacity-100'}`}
              >
                {l.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 grid md:grid-cols-2 gap-8 items-start">
        <div className="relative aspect-[3/4] rounded-xl overflow-hidden bg-white/5 shadow-2xl">
          {page.imageUrl ? (
            <Image src={page.imageUrl} alt={`Page ${page.pageNumber}`} fill className="object-cover" unoptimized />
          ) : coverUrl ? (
            <Image src={coverUrl} alt="cover" fill className="object-cover opacity-40" unoptimized />
          ) : (
            <div className="flex items-center justify-center h-full opacity-50 text-sm">No image</div>
          )}
        </div>

        <div className="space-y-6">
          <div>
            <div className="text-xs uppercase tracking-widest opacity-60">Page {page.pageNumber} / {pages.length}</div>
            <h2 className="text-2xl font-semibold mt-1">{bookTitle}</h2>
            <p className="text-sm opacity-70">by {author} — {LANGUAGE_LABELS[language]}</p>
          </div>

          <div className="text-lg leading-relaxed">
            {page.timestamps.length > 0 ? (
              <div>
                {page.timestamps.map((t, i) => (
                  <span
                    key={i}
                    className={`transition-colors ${i === activeSegmentIdx ? 'bg-yellow-300/30 rounded px-1' : ''}`}
                  >
                    {t.text}{' '}
                  </span>
                ))}
              </div>
            ) : (
              <p className="whitespace-pre-wrap">{page.storyTextDisplay}</p>
            )}
          </div>

          <div className="flex items-center gap-3">
            <Button size="icon" variant="outline" onClick={prev} disabled={pageIdx === 0}
              className="bg-white/5 border-white/20 hover:bg-white/10">
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <Button size="icon" onClick={() => setPlaying((p) => !p)} disabled={!page.audioUrl}
              className="bg-white text-black hover:bg-white/90 h-12 w-12 rounded-full">
              {playing ? <Pause className="h-5 w-5" /> : <PlayIcon className="h-5 w-5" />}
            </Button>
            <Button size="icon" variant="outline" onClick={next} disabled={pageIdx >= pages.length - 1}
              className="bg-white/5 border-white/20 hover:bg-white/10">
              <ChevronRight className="h-5 w-5" />
            </Button>

            {!page.audioUrl && (
              <span className="text-xs opacity-60 flex items-center gap-1">
                <Volume2 className="h-3 w-3" /> No audio for {language.toUpperCase()}
              </span>
            )}
          </div>

          {page.audioUrl && (
            <audio ref={audioRef} src={page.audioUrl} preload="metadata" />
          )}
        </div>
      </main>
    </div>
  );
}
