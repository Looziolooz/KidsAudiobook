import { GoogleGenerativeAI } from '@google/generative-ai';
import { z } from 'zod';
import { env } from '@/lib/env';

const genAI = new GoogleGenerativeAI(env.GOOGLE_AI_API_KEY);

const storyDataSchema = z.object({
  storyText: z.string().min(1),
  storyTextDisplay: z.string().min(1),
  characterVoices: z.array(
    z.object({
      character: z.string(),
      voiceType: z.enum(['narrator_female', 'narrator_male', 'child', 'villain', 'old_female']),
    })
  ),
  imageDescription: z.string().min(1),
  mood: z.enum(['joyful', 'mysterious', 'exciting', 'calm', 'funny', 'magical']),
  pageTransition: z.string().optional(),
});

const visualBibleSchema = z.object({
  mainCharacters: z.array(
    z.object({
      name: z.string(),
      description: z.string(),
      personality: z.string(),
    })
  ).min(1),
  colorPalette: z.string(),
  artStyle: z.string(),
  setting: z.string(),
  lightingMood: z.string(),
});

export type GeneratedStory = z.infer<typeof storyDataSchema>;
export type GeneratedVisualBible = z.infer<typeof visualBibleSchema>;

function safeParseJson<T>(text: string, schema: z.ZodType<T>, label: string): T {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(`AI returned non-JSON ${label}`);
  }
  const result = schema.safeParse(parsed);
  if (!result.success) {
    throw new Error(`AI ${label} failed validation`);
  }
  return result.data;
}

export async function generateStory(params: {
  rawText: string;
  notes?: string;
  targetAge: string;
  language: string;
  coverStyle: string;
}): Promise<GeneratedStory> {
  const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });

  const systemPrompt = `You are a master children's storyteller specializing in ages 4-9.
Transform the input text into engaging, age-appropriate story content.

IMPORTANT: Add emotion markers directly in storyText to make voices sound natural:
- [EXCLAIM]Wow! - loud enthusiastic exclamation
- [SURPRISED]Oh! - surprised reaction
- [LAUGH]Ha ha! - joyful laughing
- [CRY]Sob... - sad crying
- [SCARED]Ah! - fearful/afraid
- [WHISPER]Secrets... - quiet secret voice
- [SING]La la la! - melodic singing
- [FUNNY]He he! - playful funny
- [QUESTION]What if? - curious question
- [SOFT]Gentle... - quiet gentle voice
- [GROAN]Ugh... - unhappy complaint
- [YELL]Help! - loud urgent
- [EXCITED] - high energy passage
- [SAD] - slow melancholic
- [WORRIED] - anxious worried
- [MAGICAL] - mystical dreamy
- [CHANT] - rhythmic repetitive

Rules:
- Use simple, melodic language with rhythm and gentle repetition
- Include rich sensory details (colors, sounds, textures, smells)
- Keep sentences short (max 12-15 words per sentence)
- Add emotional warmth and gentle humor
- Include natural dialogue where appropriate
- Mark character voices with [CHARACTER_NAME]: for voice switching in TTS
- Include emotion markers in storyText for natural TTS
- Each page should feel complete yet flow naturally to the next
- The moral/lesson must emerge naturally, never preachy
- Art style: ${params.coverStyle}

Output strictly as JSON with these exact fields:
{
  "storyText": "narrative text for narration (one continuous paragraph)",
  "storyTextDisplay": "formatted text for book pages (with line breaks where appropriate)",
  "characterVoices": [{"character": "name", "voiceType": "narrator_female|narrator_male|child|villain|old_female"}],
  "imageDescription": "detailed visual scene description for image generation (2-3 sentences)",
  "mood": "joyful|mysterious|exciting|calm|funny|magical",
  "pageTransition": "brief note on how this connects to next page"
}`;

  const userPrompt = `Create a story page for children aged ${params.targetAge}.
Language: ${params.language}
Style: ${params.coverStyle}

Raw text input:
${params.rawText}

${params.notes ? `Additional notes: ${params.notes}` : ''}`;

  const result = await model.generateContent({
    contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
    systemInstruction: { role: 'system', parts: [{ text: systemPrompt }] },
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.8,
    },
  });

  return safeParseJson(result.response.text(), storyDataSchema, 'story');
}

export async function generateVisualBible(params: {
  firstPageText: string;
  targetAge: string;
  coverStyle: string;
}): Promise<GeneratedVisualBible> {
  const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });

  const systemPrompt = `You are creating a Visual Bible for a children's book illustration project.
This Visual Bible ensures visual consistency across all pages of the book.

Generate a detailed Visual Bible that includes:
1. Main characters (name, physical description, personality)
2. Color palette (consistent warm/cool tones throughout)
3. Art style description (technique, line work, textures)
4. Setting/world description
5. Lighting and mood

Output strictly as JSON:
{
  "mainCharacters": [
    {"name": "character name", "description": "physical description", "personality": "personality traits"}
  ],
  "colorPalette": "description of color scheme",
  "artStyle": "detailed art style description",
  "setting": "description of the world/environment",
  "lightingMood": "lighting and mood description"
}`;

  const userPrompt = `Create the Visual Bible for this children's book:
Story content: ${params.firstPageText}
Target age: ${params.targetAge}
Preferred style: ${params.coverStyle}`;

  const result = await model.generateContent({
    contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
    systemInstruction: { role: 'system', parts: [{ text: systemPrompt }] },
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.7,
    },
  });

  return safeParseJson(result.response.text(), visualBibleSchema, 'visual bible');
}
