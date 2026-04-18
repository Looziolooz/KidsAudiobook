import { IsomorphicCommunicate } from 'edge-tts-universal';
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
  '3-5': '+10Hz',
  '5-7': '+5Hz',
  '7-9': '+0Hz',
  '9-12': '+0Hz',
};

const CHILD_VOICE_PITCH: Record<Language, string> = {
  en: '+5Hz',
  sv: '+3Hz',
  de: '+5Hz',
  es: '+5Hz',
  fr: '+5Hz',
  it: '+5Hz',
};

type EmotionType = 'happy' | 'sad' | 'surprised' | 'scared' | 'worried' | 'angry' | 'excited' | 'calm' | 'whisper' | 'funny' | 'magical' | 'exclaim' | 'question' | 'laugh' | 'cry' | 'giggle' | 'sigh' | 'groan' | 'yell' | 'boo' | 'chant' | 'sing' | 'whine' | 'mumble' | 'clear' | 'loud' | 'soft';

const EMOTION_PROSODY: Record<EmotionType, { rate: string; pitch: string; volume: string; style?: string }> = {
  happy: { rate: '+10%', pitch: '+10Hz', volume: '+0%' },
  sad: { rate: '-15%', pitch: '-10Hz', volume: '-10%' },
  surprised: { rate: '+10%', pitch: '+20Hz', volume: '+10%' },
  scared: { rate: '-5%', pitch: '+5Hz', volume: '+10%', style: 'shivering' },
  worried: { rate: '-10%', pitch: '-5Hz', volume: '+0%' },
  angry: { rate: '+15%', pitch: '-5Hz', volume: '+20%' },
  excited: { rate: '+25%', pitch: '+15Hz', volume: '+15%' },
  calm: { rate: '-10%', pitch: '0Hz', volume: '-5%' },
  whisper: { rate: '-20%', pitch: '-15Hz', volume: '-30%' },
  funny: { rate: '+15%', pitch: '+20Hz', volume: '+5%', style: 'comedy' },
  magical: { rate: '-5%', pitch: '+10Hz', volume: '-15%', style: 'narration' },
  exclaim: { rate: '+20%', pitch: '+25Hz', volume: '+25%' },
  question: { rate: '+5%', pitch: '+15Hz', volume: '+0%' },
  laugh: { rate: '+10%', pitch: '+15Hz', volume: '+15%', style: 'comedy' },
  cry: { rate: '-20%', pitch: '-15Hz', volume: '-15%', style: 'sad' },
  giggle: { rate: '+30%', pitch: '+30Hz', volume: '+5%', style: 'comedy' },
  sigh: { rate: '-15%', pitch: '-10Hz', volume: '-20%' },
  groan: { rate: '-10%', pitch: '-20Hz', volume: '-5%', style: 'unfriendly' },
  yell: { rate: '+30%', pitch: '+5Hz', volume: '+40%', style: 'advertisement' },
  boo: { rate: '+5%', pitch: '-25Hz', volume: '+30%', style: 'narration' },
  chant: { rate: '+0%', pitch: '+10Hz', volume: '+5%', style: 'poetry-reading' },
  sing: { rate: '+5%', pitch: '+10Hz', volume: '+0%', style: 'singing' },
  whine: { rate: '-5%', pitch: '+25Hz', volume: '-5%', style: 'disgruntled' },
  mumble: { rate: '-25%', pitch: '-20Hz', volume: '-30%' },
  clear: { rate: '+0%', pitch: '0Hz', volume: '+0%' },
  loud: { rate: '+10%', pitch: '+5Hz', volume: '+30%' },
  soft: { rate: '-15%', pitch: '-5Hz', volume: '-20%' },
};

const MARKER_TO_EMOTION: Record<string, EmotionType> = {
  '[EXCLAIM]': 'exclaim',
  '[SURPRISED]': 'surprised',
  '[LAUGH]': 'laugh',
  '[CRY]': 'cry',
  '[SCARED]': 'scared',
  '[WHISPER]': 'whisper',
  '[SING]': 'sing',
  '[FUNNY]': 'funny',
  '[QUESTION]': 'question',
  '[SOFT]': 'soft',
  '[GROAN]': 'groan',
  '[YELL]': 'yell',
  '[EXCITED]': 'excited',
  '[SAD]': 'sad',
  '[WORRIED]': 'worried',
  '[MAGICAL]': 'magical',
  '[CHANT]': 'chant',
  '[GIGGLE]': 'giggle',
  '[BOO]': 'boo',
  '[SIGH]': 'sigh',
  '[WHINE]': 'whine',
  '[MUMBLE]': 'mumble',
  '[CLEAR]': 'clear',
  '[LOUD]': 'loud',
  '[HAPPY]': 'happy',
  '[ANGRY]': 'angry',
  '[SURPRISE]': 'surprised',
  '[FEAR]': 'scared',
  '[COMEDY]': 'funny',
  '[POETRY]': 'chant',
  '[NARRATE]': 'clear',
};

function extractEmotion(text: string): { emotion: EmotionType | null; cleanedText: string } {
  for (const [marker, emotion] of Object.entries(MARKER_TO_EMOTION)) {
    if (text.includes(marker)) {
      const cleaned = text.replace(new RegExp(marker.replace('[', '\\[').replace(']', '\\]'), 'gi'), '');
      return { emotion, cleanedText: cleaned };
    }
  }
  
  const lower = text.toLowerCase();
  
  if (lower.includes('!')) {
    if (lower.includes('wow') || lower.includes('oh') || lower.includes('ahi')) {
      return { emotion: 'surprised', cleanedText: text };
    }
    if (lower.includes('bravo') || lower.includes('fantastico') || lower.includes('meraviglioso') || lower.includes('incredibile') || lower.includes('wonderful') || lower.includes('amazing') || lower.includes('fantastic')) {
      return { emotion: 'excited', cleanedText: text };
    }
    return { emotion: 'happy', cleanedText: text };
  }
  
  if (lower.includes('?') || lower.includes('mah') || lower.includes('cosa') || lower.includes('chi') || lower.includes('where') || lower.includes('what')) {
    return { emotion: 'worried', cleanedText: text };
  }
  
  if (lower.includes('paura') || lower.includes('spaventato') || lower.includes('aiuto') || lower.includes('scary') || lower.includes('afraid') || lower.includes('help') || lower.includes('oh no')) {
    return { emotion: 'scared', cleanedText: text };
  }
  
  if (lower.includes('triste') || lower.includes('piangere') || lower.includes('sad') || lower.includes('cry')) {
    return { emotion: 'sad', cleanedText: text };
  }
  
  if (lower.includes('shh') || lower.includes('sss') || lower.includes('silenzio') || lower.includes('quiet') || lower.includes('sssst')) {
    return { emotion: 'whisper', cleanedText: text };
  }
  
  return { emotion: null, cleanedText: text };
}

function addPause(text: string): string {
  return text
    .replace(/\. /g, '. <break time="300ms"/> ')
    .replace(/! /g, '! <break time="400ms"/> ')
    .replace(/\? /g, '? <break time="300ms"/> ')
    .replace(/, /g, ', <break time="200ms"/> ')
    .replace(/…/g, '<break time="500ms"/>');
}

function applyRateDelta(base: string, delta: string): string {
  const baseVal = parseInt(base.replace('%', ''), 10);
  const deltaVal = parseInt(delta.replace('%', ''), 10);
  const result = baseVal + deltaVal;
  return `${result >= 0 ? '+' : ''}${result}%`;
}

function applyPitchDelta(base: string, delta: string): string {
  const baseVal = parseInt(base.replace('Hz', ''), 10);
  const deltaVal = parseInt(delta.replace('Hz', ''), 10);
  const result = baseVal + deltaVal;
  return `${result >= 0 ? '+' : ''}${result}Hz`;
}

function detectExclamation(text: string): { isExclamation: boolean; text: string } {
  if (text.includes('!')) {
    return { isExclamation: true, text };
  }
  const lower = text.toLowerCase();
  const excitedWords = ['wow', 'oh', 'aha', 'ehi', 'guarda', 'vedi', 'look', 'hey', 'oups'];
  for (const word of excitedWords) {
    if (lower.includes(word)) {
      return { isExclamation: true, text };
    }
  }
  return { isExclamation: false, text };
}

function buildSSML(text: string, voiceId: string, rate: string, pitch: string, emotion: EmotionType | null, isChild: boolean, lang: Language): string {
  const cleanText = text.replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const textWithPauses = addPause(cleanText);
  
  const prosody = emotion ? EMOTION_PROSODY[emotion] : null;
  const finalRate = prosody ? prosody.rate : (isChild ? '-10%' : rate);
  const finalPitch = prosody ? prosody.pitch : pitch;
  
  let volume = '+0%';
  if (prosody?.volume) volume = prosody.volume;
  else if (isChild) volume = '+10%';
  
  return `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='${lang.toUpperCase()}'>
  <voice name='${voiceId}'>
    <prosody rate='${finalRate}' pitch='${finalPitch}' volume='${volume}'>${textWithPauses}</prosody>
  </voice>
</speak>`;
}

interface Segment {
  text: string;
  voiceType: VoiceType;
}

interface EmotionSegment {
  text: string;
  emotion: EmotionType;
}

function splitByEmotionMarkers(text: string): EmotionSegment[] {
  const segments: EmotionSegment[] = [];
  const markers = Object.keys(MARKER_TO_EMOTION).sort((a, b) => b.length - a.length);
  
  let remaining = text;
  while (remaining.length > 0) {
    let found = false;
    for (const marker of markers) {
      const regex = new RegExp(marker.replace('[', '\\[').replace(']', '\\]'), 'gi');
      const match = remaining.match(regex);
      if (match && match.index === 0) {
        const emotion = MARKER_TO_EMOTION[marker] ?? 'clear';
        const after = remaining.slice(marker.length).trim();
        const nextMarker = markers.find(m => {
          const next = after.match(new RegExp('^' + m.replace('[', '\\[').replace(']', '\\]'), 'gi'));
          return next && next.index === 0;
        });
        let endIdx = nextMarker ? after.indexOf(nextMarker) : -1;
        if (endIdx === -1) endIdx = after.length;
        const segmentText = after.slice(0, endIdx).trim();
        if (segmentText) {
          segments.push({ text: segmentText, emotion });
        }
        remaining = endIdx < after.length ? after.slice(endIdx) : '';
        found = true;
        break;
      }
    }
    if (!found) {
      const next = remaining.search(/\[/);
      if (next === -1) {
        if (remaining.trim()) {
          segments.push({ text: remaining.trim(), emotion: 'clear' });
        }
        break;
      }
      if (next > 0) {
        segments.push({ text: remaining.slice(0, next).trim(), emotion: 'clear' });
      }
      remaining = remaining.slice(next);
    }
  }
  
  return segments.length ? segments : [{ text: text.trim(), emotion: 'clear' }];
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

async function synthesizeWithEmotion(text: string, voice: string, rate: string, pitch: string, lang: Language, voiceType: VoiceType): Promise<Buffer> {
  const isChild = voiceType === 'child_male' || voiceType === 'child_female';
  const emotionSegments = splitByEmotionMarkers(text);
  
  console.log(`[edge-tts] Processing ${emotionSegments.length} emotion segments`);
  
  return withRetry(
    async () => {
      const allChunks: Buffer[] = [];
      
      for (let i = 0; i < emotionSegments.length; i++) {
        const seg = emotionSegments[i];
        const prosody = EMOTION_PROSODY[seg.emotion];
        const segRate = isChild ? '-10%' : rate;
        const segPitch = isChild ? '+5Hz' : pitch;
        
        const finalRate = applyRateDelta(segRate, prosody.rate);
        const finalPitch = applyPitchDelta(segPitch, prosody.pitch);
        const finalVolume = isChild ? '+10%' : prosody.volume;
        const style = prosody.style;
        
        if (i > 0) {
          await new Promise(resolve => setTimeout(resolve, 150));
        }
        
        const tts = new IsomorphicCommunicate(seg.text, { 
          voice: voice as `en-US-${string}`, 
          rate: finalRate, 
          pitch: finalPitch, 
          volume: finalVolume,
        });
        
        const chunks: Buffer[] = [];
        for await (const chunk of tts.stream()) {
          if (chunk.type === 'audio' && chunk.data) {
            chunks.push(Buffer.from(chunk.data));
          }
        }
        
        if (chunks.length === 0) {
          console.warn(`[edge-tts] No audio for segment ${i}: "${seg.text.slice(0, 20)}..."`);
          continue;
        }
        
        allChunks.push(...chunks);
      }
      
      const buffer = Buffer.concat(allChunks);
      if (buffer.length === 0) throw new Error('Empty audio');
      return buffer;
    },
    { maxAttempts: 3, timeout: 30_000, delayMs: 2000 }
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
  const basePitch = PITCH_BY_AGE[params.targetAge];
  const segments = parseMultiVoice(params.storyText, params.characterVoices, params.narratorVoice);

  const buffers: Buffer[] = [];
  const timestamps: AudioTimestamp[] = [];
  let offset = 0;

  for (const seg of segments) {
    const voiceId = VOICE_MAP[params.language][seg.voiceType] ?? VOICE_MAP[params.language].narrator_female;
    const isChildVoice = seg.voiceType === 'child_male' || seg.voiceType === 'child_female';
    const pitch = isChildVoice ? CHILD_VOICE_PITCH[params.language] : basePitch;
    
    const emotionSegments = splitByEmotionMarkers(seg.text);
    if (emotionSegments.length > 1) {
      console.log(`[edge-tts] Multiple emotions in segment: ${emotionSegments.map(s => s.emotion).join(', ')}`);
    }
    
    const buf = await synthesizeWithEmotion(seg.text, voiceId, rate, pitch, params.language, seg.voiceType);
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