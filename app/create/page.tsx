'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  LANGUAGE_LABELS, TARGET_AGE_LABELS, COVER_STYLE_LABELS,
  type Language, type TargetAge, type CoverStyle, type NarratorGender,
} from '@/types';

const schema = z.object({
  title: z.string().min(1, 'Title is required').max(200),
  author: z.string().min(1, 'Author is required').max(100),
  targetAge: z.enum(['3-5', '5-7', '7-9', '9-12']),
  primaryLanguage: z.enum(['en', 'sv', 'de', 'es', 'fr', 'it']),
  coverStyle: z.enum(['watercolor', 'cartoon', 'storybook', 'manga']),
  narratorGender: z.enum(['female', 'male', 'child_female', 'child_male']),
});
type FormValues = z.infer<typeof schema>;

export default function CreatePage() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    register, handleSubmit, setValue, watch, formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      targetAge: '5-7',
      primaryLanguage: 'en',
      coverStyle: 'storybook',
      narratorGender: 'female',
    },
  });

  const targetAge = watch('targetAge');
  const primaryLanguage = watch('primaryLanguage');
  const coverStyle = watch('coverStyle');
  const narratorGender = watch('narratorGender');

  async function onSubmit(values: FormValues) {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/books', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...values, languages: [values.primaryLanguage] }),
      });
      if (!res.ok) {
        setError('Could not create book');
        setSubmitting(false);
        return;
      }
      const { book } = await res.json();
      router.push(`/create/${book.id}`);
    } catch {
      setError('Network error');
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <main className="container mx-auto px-4 py-12">
        <div className="max-w-2xl mx-auto">
          <h1 className="text-3xl font-bold mb-2">Create a new book</h1>
          <p className="text-muted-foreground mb-8">
            Set the basics. You can change everything later.
          </p>

          <Card className="p-6">
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="title">Book Title</Label>
                  <Input id="title" placeholder="The Little Fox" {...register('title')} />
                  {errors.title && <p className="text-sm text-destructive">{errors.title.message}</p>}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="author">Author</Label>
                  <Input id="author" placeholder="Your name" {...register('author')} />
                  {errors.author && <p className="text-sm text-destructive">{errors.author.message}</p>}
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-2">
                  <Label>Target Age</Label>
                  <Select value={targetAge} onValueChange={(v) => setValue('targetAge', v as TargetAge)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(TARGET_AGE_LABELS).map(([v, l]) => (
                        <SelectItem key={v} value={v}>{l}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Primary Language</Label>
                  <Select value={primaryLanguage} onValueChange={(v) => setValue('primaryLanguage', v as Language)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(LANGUAGE_LABELS).map(([v, l]) => (
                        <SelectItem key={v} value={v}>{l}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Cover Style</Label>
                  <Select value={coverStyle} onValueChange={(v) => setValue('coverStyle', v as CoverStyle)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(COVER_STYLE_LABELS).map(([v, l]) => (
                        <SelectItem key={v} value={v}>{l}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Narrator Voice</Label>
                <div className="grid grid-cols-3 gap-3">
                  {(['female', 'male', 'child_female', 'child_male'] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setValue('narratorGender', g as NarratorGender)}
                      className={`p-4 border rounded-lg font-medium capitalize transition-colors ${
                        narratorGender === g ? 'border-primary bg-primary/5 text-primary' : 'border-muted hover:border-muted-foreground/50'
                      }`}
                    >
                      {g === 'child_female' ? 'Child (F)' : g === 'child_male' ? 'Child (M)' : `${g} Voice`}
                    </button>
                  ))}
                </div>
              </div>

              {error && <p className="text-sm text-destructive">{error}</p>}

              <div className="flex justify-end gap-3 pt-4 border-t">
                <Button type="button" variant="outline" onClick={() => router.push('/dashboard')}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? 'Creating…' : 'Create Book'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      </main>
    </div>
  );
}
