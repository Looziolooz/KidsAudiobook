import { tts } from 'edge-tts';
import { uploadToR2 } from './r2-storage';
import { withRetry } from '@/lib/utils/retry';
import { VOICE_MAP, type Language, type VoiceType, type AudioTimestamp, type TargetAge } from '@/types';

const RATE_BY_AGE: Record<TargetAge, string> = {
  '3-5': '-15%',
  '5-7': '-10%',
  '7-9': '-5%',
  '9-12': '0%',
};

const PITCH_BY_AGE: Record<TargetAge, string> = {
  '3-5': '+5Hz',
  '5-7': '+0Hz',
  '7-9': '+0Hz',
  '9-12': '+0Hz',
};

interface Segment {
  text: string;
  voiceType: VoiceType;
}

function parseMultiVoice(
  storyText: string,
  characterVoices: Array<{ character: string; voiceType: VoiceType }>,
  defaultVoice: VoiceType
): Segment[] {
  const map = new Map(characterVoices.map((cv) => [cv.character.toUpperCase(), cv.voiceType]));
  const out: Segment[] = [];
  const regex = /\[([^\]]+)\]:\s*("([^"]*)"|([^\n]*))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(storyText)) !== null) {
    if (match.index > lastIndex) {
      const before = storyText.slice(lastIndex, match.index).trim();
      if (before) out.push({ text: before, voiceType: defaultVoice });
    }
    const charName = match[1].toUpperCase();
    const spoken = (match[3] ?? match[4] ?? '').trim();
    if (spoken) out.push({ text: spoken, voiceType: map.get(charName) ?? defaultVoice });
    lastIndex = regex.lastIndex;
  }
  const tail = storyText.slice(lastIndex).trim();
  if (tail) out.push({ text: tail, voiceType: defaultVoice });

  return out.length ? out : [{ text: storyText.trim(), voiceType: defaultVoice }];
}

function estimateDuration(text: string, rate: string): number {
  const baseWPS = 2.4;
  const rateMultiplier = 1 + parseInt(rate.replace('%', ''), 10) / 100;
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(0.8, words / (baseWPS * rateMultiplier));
}

async function synthesize(text: string, voice: string, rate: string, pitch: string): Promise<Buffer> {
  return withRetry(
    () => tts(text, { voice, rate, pitch, volume: '+0%' }),
    { maxAttempts: 3, timeout: 30_000, delayMs: 1500 }
  );
}

export interface PageAudioResult {
  url: string;
  r2Key: string;
  duration: number;
  timestamps: AudioTimestamp[];
}

export async function generatePageAudio(params: {
  bookId: string;
  pageNumber: number;
  storyText: string;
  characterVoices: Array<{ character: string; voiceType: VoiceType }>;
  language: Language;
  targetAge: TargetAge;
  narratorVoice: VoiceType;
}): Promise<PageAudioResult> {
  const rate = RATE_BY_AGE[params.targetAge];
  const pitch = PITCH_BY_AGE[params.targetAge];
  const segments = parseMultiVoice(params.storyText, params.characterVoices, params.narratorVoice);

  const buffers: Buffer[] = [];
  const timestamps: AudioTimestamp[] = [];
  let offset = 0;

  for (const seg of segments) {
    const voiceId = VOICE_MAP[params.language][seg.voiceType] ?? VOICE_MAP[params.language].narrator_female;
    const buf = await synthesize(seg.text, voiceId, rate, pitch);
    const dur = estimateDuration(seg.text, rate);
    timestamps.push({ start: offset, end: offset + dur, text: seg.text });
    offset += dur;
    buffers.push(buf);
  }

  const full = Buffer.concat(buffers);
  const r2Key = `books/${params.bookId}/audio/${params.language}/page-${String(params.pageNumber).padStart(3, '0')}.mp3`;
  const url = await uploadToR2(r2Key, full, 'audio/mpeg');

  return { url, r2Key, duration: offset, timestamps };
}
