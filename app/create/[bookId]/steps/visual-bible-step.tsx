'use client';

import { useEffect, useRef, useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import {
  AlertCircle, CheckCircle, ChevronDown, ChevronUp, Loader2,
  MapPin, Palette, RefreshCw, Sun, User,
} from 'lucide-react';
import type { VisualBible } from '@/types';
import type { DbBook } from '../wizard-client';

const schema = z.object({
  artStyle: z.string().min(10, 'Be more specific (10+ chars)'),
  colorPalette: z.string().min(5, 'Specify main colors'),
  setting: z.string().min(10, 'Describe the world'),
  lightingMood: z.string().min(5, 'Describe light/mood'),
  mainCharacters: z
    .array(
      z.object({
        name: z.string().min(1, 'Name required'),
        description: z.string().min(15, 'Add more detail — this is injected into every image prompt'),
        personality: z.string().min(3, 'Short personality note'),
      })
    )
    .min(1, 'At least one character'),
});
type FormValues = z.infer<typeof schema>;

const FIELD_TIPS = {
  artStyle:
    'Be specific. E.g. "soft watercolor washes with delicate ink outlines, warm paper texture, classic Scandinavian picture book feel"',
  colorPalette:
    'List key colors for each character and setting. E.g. "cobalt blue for Blu, warm gold for Sole, silvery-white for Vento"',
  description:
    'CRITICAL for consistency: include exact colors, body proportions, clothing, distinctive features. The AI uses this identical description for EVERY page.',
  setting: 'Describe the world: landscape, architecture, recurring elements.',
  lightingMood:
    'Light changes the mood. E.g. "warm golden afternoon light throughout, dramatic prismatic light during rainbow scenes"',
};

interface Props {
  book: DbBook;
  onRefresh: () => Promise<void>;
  onLoading: (v: boolean) => void;
}

export function VisualBibleStep({ book, onRefresh, onLoading }: Props) {
  const initial = (book.visual_bible ?? null) as VisualBible | null;
  const firstPage = [...book.pages].sort((a, b) => a.page_number - b.page_number)[0];
  const hasRawText = !!firstPage?.raw_text?.trim();

  const [expandedChar, setExpandedChar] = useState<number | null>(0);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [regenerating, setRegenerating] = useState(false);

  const { register, control, handleSubmit, reset, watch, formState: { errors, isDirty } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: initial ?? {
      artStyle: '',
      colorPalette: '',
      setting: '',
      lightingMood: '',
      mainCharacters: [{ name: '', description: '', personality: '' }],
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'mainCharacters' });
  const formValues = watch();
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedJson = useRef<string>(JSON.stringify(initial ?? {}));

  useEffect(() => {
    if (!isDirty) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      const payload = JSON.stringify(formValues);
      if (payload === lastSavedJson.current) return;
      const parsed = schema.safeParse(formValues);
      if (!parsed.success) return; // skip autosave when invalid
      setSaveState('saving');
      setSaveError(null);
      const res = await fetch(`/api/books/${book.id}/visual-bible`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setSaveError(body.details ?? body.error ?? 'Save failed');
        setSaveState('error');
        return;
      }
      lastSavedJson.current = payload;
      setSaveState('saved');
      setTimeout(() => setSaveState('idle'), 1500);
    }, 1500);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [formValues, isDirty, book.id]);

  async function regenerate() {
    if (!firstPage) return;
    setRegenerating(true);
    onLoading(true);
    try {
      const res = await fetch('/api/generate/visual-bible', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstPageText: firstPage.raw_text,
          targetAge: book.target_age,
          coverStyle: book.cover_style,
          bookId: book.id,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setSaveError(body.error ?? 'Regeneration failed');
        return;
      }
      const { data } = await res.json();
      reset(data);
      lastSavedJson.current = JSON.stringify(data);
      await onRefresh();
    } finally {
      setRegenerating(false);
      onLoading(false);
    }
  }

  async function saveAndContinue(values: FormValues) {
    onLoading(true);
    const res = await fetch(`/api/books/${book.id}/visual-bible`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    });
    if (res.ok) {
      lastSavedJson.current = JSON.stringify(values);
      await onRefresh();
    }
    onLoading(false);
  }

  return (
    <form onSubmit={handleSubmit(saveAndContinue)} className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold mb-1">Visual Bible</h2>
        <p className="text-muted-foreground">
          The DNA that keeps characters and style consistent across every page.
          Review what the AI generated, refine it, and lock it in before image generation.
        </p>
      </div>

      <div className="flex items-center justify-between flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={regenerate}
          disabled={regenerating || !hasRawText}
          className="gap-2"
        >
          <RefreshCw className={`h-4 w-4 ${regenerating ? 'animate-spin' : ''}`} />
          {regenerating ? 'Regenerating…' : initial ? 'Regenerate with AI' : 'Generate with AI'}
        </Button>

        <div className="text-sm flex items-center gap-2">
          {saveState === 'saving' && (
            <span className="flex items-center gap-1 text-muted-foreground">
              <Loader2 className="h-3 w-3 animate-spin" /> Saving…
            </span>
          )}
          {saveState === 'saved' && (
            <span className="flex items-center gap-1 text-green-600">
              <CheckCircle className="h-3 w-3" /> Saved
            </span>
          )}
          {saveState === 'error' && saveError && (
            <span className="flex items-center gap-1 text-destructive">
              <AlertCircle className="h-3 w-3" /> {saveError}
            </span>
          )}
        </div>
      </div>

      {!hasRawText && (
        <Card className="border-amber-300 bg-amber-50 dark:bg-amber-950/20">
          <CardContent className="p-4 text-sm text-amber-900 dark:text-amber-200 flex gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            Add text to page 1 before generating a Visual Bible.
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Palette className="h-4 w-4 text-primary" />
            <h3 className="font-semibold">Art style</h3>
          </div>
          <p className="text-xs text-muted-foreground">{FIELD_TIPS.artStyle}</p>
          <Textarea rows={3} className="font-mono text-sm" {...register('artStyle')} />
          {errors.artStyle && <p className="text-xs text-destructive">{errors.artStyle.message}</p>}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Sun className="h-4 w-4 text-yellow-500" />
            <h3 className="font-semibold">Color palette</h3>
          </div>
          <p className="text-xs text-muted-foreground">{FIELD_TIPS.colorPalette}</p>
          <Textarea rows={2} className="font-mono text-sm" {...register('colorPalette')} />
          {errors.colorPalette && <p className="text-xs text-destructive">{errors.colorPalette.message}</p>}
        </CardContent>
      </Card>

      <div className="space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-primary" />
            <h3 className="font-semibold">Characters</h3>
            <span className="text-xs text-muted-foreground">({fields.length})</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              append({ name: '', description: '', personality: '' });
              setExpandedChar(fields.length);
            }}
          >
            + Add character
          </Button>
        </div>

        <Card className="bg-blue-50 border-blue-200 dark:bg-blue-950/20 dark:border-blue-900">
          <CardContent className="p-3 text-xs text-blue-900 dark:text-blue-200">
            <strong>Why detail matters:</strong> each character description is injected into every image prompt.
            Be specific: exact colors, proportions, clothing, distinctive features.
          </CardContent>
        </Card>

        {fields.map((field, index) => (
          <Card
            key={field.id}
            className={`transition-colors ${expandedChar === index ? 'border-primary shadow-sm' : ''}`}
          >
            <button
              type="button"
              onClick={() => setExpandedChar(expandedChar === index ? null : index)}
              className="w-full p-4 flex items-center justify-between text-left"
            >
              <div className="flex items-center gap-3">
                <div className="h-7 w-7 rounded-full bg-primary/10 text-primary font-bold text-sm flex items-center justify-center">
                  {index + 1}
                </div>
                <div>
                  <div className="font-medium">
                    {watch(`mainCharacters.${index}.name`) || `Character ${index + 1}`}
                  </div>
                  <div className="text-xs text-muted-foreground line-clamp-1">
                    {watch(`mainCharacters.${index}.personality`) || 'Click to edit'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1">
                {fields.length > 1 && (
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={(e) => {
                      e.stopPropagation();
                      remove(index);
                      if (expandedChar === index) setExpandedChar(null);
                    }}
                    className="text-xs px-2 py-1 rounded text-destructive hover:bg-destructive/10"
                  >
                    Remove
                  </span>
                )}
                {expandedChar === index ? (
                  <ChevronUp className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                )}
              </div>
            </button>

            {expandedChar === index && (
              <div className="px-4 pb-5 pt-1 space-y-4 border-t">
                <div className="space-y-1">
                  <Label>Name *</Label>
                  <Input placeholder="Blu, Sole, Vento…" {...register(`mainCharacters.${index}.name`)} />
                  {errors.mainCharacters?.[index]?.name && (
                    <p className="text-xs text-destructive">{errors.mainCharacters[index]?.name?.message}</p>
                  )}
                </div>
                <div className="space-y-1">
                  <Label>Physical description *</Label>
                  <p className="text-xs text-muted-foreground">{FIELD_TIPS.description}</p>
                  <Textarea
                    rows={3}
                    className="font-mono text-sm"
                    placeholder="Small round cloud, distinctive SOFT COBALT BLUE color (never white). Two large oval expressive eyes…"
                    {...register(`mainCharacters.${index}.description`)}
                  />
                  {errors.mainCharacters?.[index]?.description && (
                    <p className="text-xs text-destructive">
                      {errors.mainCharacters[index]?.description?.message}
                    </p>
                  )}
                </div>
                <div className="space-y-1">
                  <Label>Personality *</Label>
                  <Input
                    placeholder="Curious, gentle, prone to daydreaming"
                    {...register(`mainCharacters.${index}.personality`)}
                  />
                  {errors.mainCharacters?.[index]?.personality && (
                    <p className="text-xs text-destructive">
                      {errors.mainCharacters[index]?.personality?.message}
                    </p>
                  )}
                </div>
              </div>
            )}
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-green-600" />
            <h3 className="font-semibold">Setting</h3>
          </div>
          <p className="text-xs text-muted-foreground">{FIELD_TIPS.setting}</p>
          <Textarea rows={2} className="font-mono text-sm" {...register('setting')} />
          {errors.setting && <p className="text-xs text-destructive">{errors.setting.message}</p>}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Sun className="h-4 w-4 text-orange-500" />
            <h3 className="font-semibold">Lighting &amp; mood</h3>
          </div>
          <p className="text-xs text-muted-foreground">{FIELD_TIPS.lightingMood}</p>
          <Input className="font-mono text-sm" {...register('lightingMood')} />
          {errors.lightingMood && <p className="text-xs text-destructive">{errors.lightingMood.message}</p>}
        </CardContent>
      </Card>

      <div className="flex items-center gap-2 p-3 rounded-lg border border-green-300 bg-green-50 dark:bg-green-950/20 dark:border-green-900 text-sm">
        <CheckCircle className="h-4 w-4 text-green-600 shrink-0" />
        <span className="text-green-900 dark:text-green-200">
          Safety level: <strong>STRICT</strong> — all generated images are filtered for 0-12.
        </span>
      </div>

      <div className="flex justify-end pt-2">
        <Button type="submit">Save Visual Bible</Button>
      </div>
    </form>
  );
}
