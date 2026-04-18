'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { BookConfig, Language, TargetAge, CoverStyle, NarratorGender, LANGUAGE_LABELS, TARGET_AGE_LABELS, COVER_STYLE_LABELS } from '@/types';
import { Languages, BookOpen, User, Sparkles } from 'lucide-react';

const basicInfoSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200),
  author: z.string().min(1, 'Author name is required').max(100),
  targetAge: z.enum(['3-5', '5-7', '7-9', '9-12']),
  primaryLanguage: z.enum(['en', 'sv', 'de', 'es', 'fr', 'it']),
  coverStyle: z.enum(['watercolor', 'cartoon', 'storybook', 'manga']),
  narratorGender: z.enum(['female', 'male', 'child_female', 'child_male']),
});

type BasicInfoForm = z.infer<typeof basicInfoSchema>;

interface BasicInfoProps {
  initialData?: Partial<BookConfig>;
  onNext: (data: BookConfig) => void;
}

export function BasicInfo({ initialData, onNext }: BasicInfoProps) {
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<BasicInfoForm>({
    resolver: zodResolver(basicInfoSchema),
    defaultValues: {
      title: initialData?.title || '',
      author: initialData?.author || '',
      targetAge: initialData?.targetAge || '5-7',
      primaryLanguage: initialData?.primaryLanguage || 'en',
      coverStyle: initialData?.coverStyle || 'storybook',
      narratorGender: initialData?.narratorGender || 'female',
    },
  });

  const primaryLanguage = watch('primaryLanguage');
  const targetAge = watch('targetAge');
  const coverStyle = watch('coverStyle');
  const narratorGender = watch('narratorGender');

  const onSubmit = (data: BasicInfoForm) => {
    onNext({
      title: data.title,
      author: data.author,
      targetAge: data.targetAge as TargetAge,
      primaryLanguage: data.primaryLanguage as Language,
      languages: [data.primaryLanguage as Language],
      coverStyle: data.coverStyle as CoverStyle,
      narratorGender: data.narratorGender as NarratorGender,
      pages: [],
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
      <div className="space-y-2">
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <BookOpen className="h-6 w-6 text-primary" />
          Book Information
        </h2>
        <p className="text-muted-foreground">
          Start by entering the basic information about your children&apos;s book.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="title">Book Title</Label>
          <Input
            id="title"
            placeholder="The Little Fox's Adventure"
            {...register('title')}
          />
          {errors.title && (
            <p className="text-sm text-destructive">{errors.title.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="author">Author Name</Label>
          <Input
            id="author"
            placeholder="Your name"
            {...register('author')}
          />
          {errors.author && (
            <p className="text-sm text-destructive">{errors.author.message}</p>
          )}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <div className="space-y-2">
          <Label>Target Age</Label>
          <Select
            value={targetAge}
            onValueChange={(value) => setValue('targetAge', value as TargetAge)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(TARGET_AGE_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.targetAge && (
            <p className="text-sm text-destructive">{errors.targetAge.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label>
            <span className="flex items-center gap-1">
              <Languages className="h-4 w-4" />
              Primary Language
            </span>
          </Label>
          <Select
            value={primaryLanguage}
            onValueChange={(value) => setValue('primaryLanguage', value as Language)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(LANGUAGE_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.primaryLanguage && (
            <p className="text-sm text-destructive">{errors.primaryLanguage.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label>
            <span className="flex items-center gap-1">
              <Sparkles className="h-4 w-4" />
              Cover Style
            </span>
          </Label>
          <Select
            value={coverStyle}
            onValueChange={(value) => setValue('coverStyle', value as CoverStyle)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(COVER_STYLE_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.coverStyle && (
            <p className="text-sm text-destructive">{errors.coverStyle.message}</p>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <Label>
          <span className="flex items-center gap-1">
            <User className="h-4 w-4" />
            Narrator Voice
          </span>
        </Label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {(['female', 'male', 'child_female', 'child_male'] as const).map((gender) => (
            <label
              key={gender}
              className={`flex items-center justify-center p-4 border rounded-lg cursor-pointer transition-all ${
                narratorGender === gender
                  ? 'border-primary bg-primary/5 text-primary'
                  : 'border-muted hover:border-muted-foreground/50'
              }`}
            >
              <input
                type="radio"
                value={gender}
                checked={narratorGender === gender}
                onChange={(e) => setValue('narratorGender', e.target.value as NarratorGender)}
                className="sr-only"
              />
              <span className="font-medium capitalize">{gender === 'child_female' ? 'Girl' : gender === 'child_male' ? 'Boy' : `${gender}`}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="flex justify-end">
        <Button type="submit" size="lg">
          Next: Add Pages
        </Button>
      </div>
    </form>
  );
}
