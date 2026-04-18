export type TargetAge = '3-5' | '5-7' | '7-9' | '9-12';
export type CoverStyle = 'watercolor' | 'cartoon' | 'storybook' | 'manga';
export type NarratorGender = 'female' | 'male' | 'child_female' | 'child_male';
export type Language = 'en' | 'sv' | 'de' | 'es' | 'fr' | 'it';
export type BookStatus = 'draft' | 'generating' | 'complete' | 'error';
export type ExportType = 'pdf_small' | 'pdf_medium' | 'pdf_large' | 'epub' | 'video_youtube' | 'video_tiktok' | 'video_instagram';
export type ExportStatus = 'pending' | 'generating' | 'ready' | 'error';
export type Mood = 'joyful' | 'mysterious' | 'exciting' | 'calm' | 'funny' | 'magical';
export type VoiceType = 'narrator_female' | 'narrator_male' | 'child_male' | 'child_female' | 'villain' | 'old_female';

export interface BookConfig {
  id?: string;
  userId?: string;
  title: string;
  author: string;
  targetAge: TargetAge;
  primaryLanguage: Language;
  languages: Language[];
  coverStyle: CoverStyle;
  narratorGender: NarratorGender;
  pages: PageInput[];
  visualBible?: VisualBible;
  status?: BookStatus;
  errorMessage?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PageInput {
  pageNumber: number;
  rawText: string;
  notes?: string;
}

export interface PageData extends PageInput {
  id?: string;
  bookId?: string;
  storyData?: Record<Language, StoryData>;
  imagePrompt?: string;
  imageUrl?: string;
  audioUrls?: Record<Language, string>;
  audioTimestamps?: Record<Language, AudioTimestamp[]>;
  mood?: Mood;
  createdAt?: string;
}

export interface StoryData {
  storyText: string;
  storyTextDisplay: string;
  characterVoices: CharacterVoice[];
  imageDescription: string;
  mood: Mood;
  pageTransition?: string;
}

export interface CharacterVoice {
  character: string;
  voiceType: VoiceType;
}

export interface VisualBible {
  mainCharacters: MainCharacter[];
  colorPalette: string;
  artStyle: string;
  setting: string;
  lightingMood: string;
}

export interface MainCharacter {
  name: string;
  description: string;
  personality: string;
}

export interface AudioTimestamp {
  start: number;
  end: number;
  text: string;
}

export interface ExportRecord {
  id?: string;
  bookId: string;
  type: ExportType;
  language?: Language;
  url?: string;
  sizeBytes?: number;
  status: ExportStatus;
  createdAt?: string;
  expiresAt?: string;
}

export interface SocialKit {
  id?: string;
  bookId: string;
  platform: string;
  assetUrls: Record<Language, string[]>;
  captions: Record<Language, string>;
  hashtags: Record<Language, string[]>;
  createdAt?: string;
}

export const LANGUAGE_LABELS: Record<Language, string> = {
  en: 'English',
  sv: 'Swedish',
  de: 'German',
  es: 'Spanish',
  fr: 'French',
  it: 'Italian',
};

export const TARGET_AGE_LABELS: Record<TargetAge, string> = {
  '3-5': '3-5 years',
  '5-7': '5-7 years',
  '7-9': '7-9 years',
  '9-12': '9-12 years',
};

export const COVER_STYLE_LABELS: Record<CoverStyle, string> = {
  watercolor: 'Watercolor',
  cartoon: 'Cartoon',
  storybook: 'Storybook',
  manga: 'Manga/Anime',
};

export const VOICE_MAP: Record<Language, Record<VoiceType, string>> = {
  en: {
    narrator_female: 'en-US-EmmaMultilingualNeural',
    narrator_male: 'en-US-BrianMultilingualNeural',
    child_male: 'en-US-BrianNeural',
    child_female: 'en-US-AnaNeural',
    villain: 'en-US-DavisNeural',
    old_female: 'en-US-AvaMultilingualNeural',
  },
  sv: {
    narrator_female: 'sv-SE-SofieNeural',
    narrator_male: 'sv-SE-MattiasNeural',
    child_male: 'sv-SE-MattiasNeural',
    child_female: 'sv-SE-SofieNeural',
    villain: 'sv-SE-MattiasNeural',
    old_female: 'sv-SE-SofieNeural',
  },
  de: {
    narrator_female: 'de-DE-SeraphinaMultilingualNeural',
    narrator_male: 'de-DE-FlorianMultilingualNeural',
    child_male: 'de-DE-KillianNeural',
    child_female: 'de-DE-AmalaNeural',
    villain: 'de-DE-KillianNeural',
    old_female: 'de-DE-SeraphinaMultilingualNeural',
  },
  es: {
    narrator_female: 'es-ES-ElviraNeural',
    narrator_male: 'es-ES-AlvaroNeural',
    child_male: 'es-ES-AlvaroNeural',
    child_female: 'es-ES-XimenaNeural',
    villain: 'es-ES-AlvaroNeural',
    old_female: 'es-ES-ElviraNeural',
  },
  fr: {
    narrator_female: 'fr-FR-VivienneMultilingualNeural',
    narrator_male: 'fr-FR-RemyMultilingualNeural',
    child_male: 'fr-FR-HenriNeural',
    child_female: 'fr-FR-EloiseNeural',
    villain: 'fr-FR-RemyMultilingualNeural',
    old_female: 'fr-FR-VivienneMultilingualNeural',
  },
  it: {
    narrator_female: 'it-IT-ElsaNeural',
    narrator_male: 'it-IT-GiuseppeMultilingualNeural',
    child_male: 'it-IT-DiegoNeural',
    child_female: 'it-IT-IsabellaNeural',
    villain: 'it-IT-GiuseppeMultilingualNeural',
    old_female: 'it-IT-ElsaNeural',
  },
};

export const BOOK_FORMATS = {
  small: {
    label: 'Small (6×9")',
    widthIn: 6,
    heightIn: 9,
    printDPI: 300,
    bleedIn: 0.125,
    marginInnerIn: 0.5,
    marginOuterIn: 0.375,
    bestFor: 'Novelle, libri capitoli',
  },
  medium: {
    label: 'Medium (8.5×8.5")',
    widthIn: 8.5,
    heightIn: 8.5,
    printDPI: 300,
    bleedIn: 0.125,
    marginInnerIn: 0.5,
    marginOuterIn: 0.375,
    bestFor: 'Picture book classico, Amazon KDP',
  },
  large: {
    label: 'Large (8.5×11")',
    widthIn: 8.5,
    heightIn: 11,
    printDPI: 300,
    bleedIn: 0.125,
    marginInnerIn: 0.5,
    marginOuterIn: 0.375,
    bestFor: 'Grandi illustrazioni, libri attività',
  },
};

export const VIDEO_FORMATS = {
  youtube: { width: 1920, height: 1080, fps: 30, label: 'YouTube Landscape' },
  tiktok: { width: 1080, height: 1920, fps: 30, label: 'TikTok / Reels Portrait' },
  instagram_square: { width: 1080, height: 1080, fps: 30, label: 'Instagram Square' },
};

export const SOCIAL_FORMATS = {
  instagram_post: { width: 1080, height: 1080 },
  instagram_story: { width: 1080, height: 1920 },
  facebook_post: { width: 1200, height: 630 },
  tiktok_cover: { width: 1080, height: 1920 },
  youtube_thumbnail: { width: 1280, height: 720 },
  linkedin: { width: 1200, height: 627 },
  x_twitter: { width: 1200, height: 675 },
};
