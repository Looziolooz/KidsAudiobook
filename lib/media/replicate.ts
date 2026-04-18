import Replicate from 'replicate';
import { env } from '@/lib/env';
import { uploadToR2 } from './r2-storage';
import { withRetry } from '@/lib/utils/retry';
import type { CoverStyle, TargetAge, VisualBible } from '@/types';

const replicate = new Replicate({ auth: env.REPLICATE_API_TOKEN });

const AGE_STYLE_PREFIXES: Record<TargetAge, string> = {
  '3-5':
    "children's board book illustration, bold simple shapes, high contrast primary colors, rounded friendly forms, minimal background, flat design, safe for toddlers, NO photorealism",
  '5-7':
    "classic children's storybook illustration, warm colors, expressive characters, cozy atmosphere, professional picture book quality, NO photorealism, NO scary elements",
  '7-9':
    "children's storybook illustration, rich detailed backgrounds, expressive characters, golden hour lighting, cozy and inviting, professional illustration, NO photorealism",
  '9-12':
    "children's graphic novel illustration, rich saturated colors, detailed character expressions, dynamic composition, adventurous mood, age-appropriate, NO photorealism, NO adult themes",
};

const STYLE_DESCRIPTORS: Record<CoverStyle, string> = {
  watercolor: 'soft watercolor painting, gentle textures, flowing colors',
  cartoon: 'bright cartoon style, clean lines, vibrant flat colors',
  storybook: 'classic storybook illustration, warm cozy feel',
  manga: 'soft manga/anime style, big expressive eyes, cel-shaded',
};

const UNIVERSAL_NEGATIVE_PROMPT = [
  'violence', 'blood', 'gore', 'weapons', 'war', 'death',
  'scary', 'horror', 'monster threatening', 'dark menacing',
  'adult content', 'sexual', 'romantic kiss', 'nsfw',
  'alcohol', 'drugs', 'cigarette',
  'photorealistic', 'photograph', 'photo', 'hyperrealistic',
  'real child', 'realistic child face', 'real person',
  'blurry', 'low quality', 'watermark', 'text', 'words', 'letters',
  'signature', 'ugly', 'deformed', 'mutated', 'extra limbs',
  'gun', 'knife', 'sword', 'blood stain',
  'terrified expression', 'screaming in fear',
].join(', ');

function buildImagePrompt(
  sceneDescription: string,
  visualBible: VisualBible | undefined | null,
  targetAge: TargetAge,
  coverStyle: CoverStyle,
  pageNumber: number,
  totalPages: number
): string {
  const stylePrefix = AGE_STYLE_PREFIXES[targetAge];
  const styleDescriptor = STYLE_DESCRIPTORS[coverStyle];

  const characterDescriptions = visualBible?.mainCharacters?.length
    ? visualBible.mainCharacters.map((c) => `${c.name}: ${c.description}`).join('. ')
    : 'friendly child-appropriate protagonists';

  const narrativePosition =
    pageNumber === 1
      ? 'establishing shot, introduce setting warmly'
      : pageNumber === totalPages
        ? 'final scene, warm resolution, hopeful ending'
        : 'mid-story scene, engaging and dynamic';

  return [
    stylePrefix,
    styleDescriptor,
    'masterpiece, best quality, highly detailed',
    '',
    'CONSISTENT CHARACTERS (keep identical across pages):',
    characterDescriptions,
    '',
    `ART STYLE: ${visualBible?.artStyle || styleDescriptor}`,
    `COLOR PALETTE: ${visualBible?.colorPalette || 'warm, inviting colors'}`,
    `SETTING: ${visualBible?.setting || 'child-friendly environment'}`,
    `LIGHTING: ${visualBible?.lightingMood || 'soft warm light'}`,
    `NARRATIVE POSITION: ${narrativePosition}`,
    '',
    'SCENE:',
    sceneDescription,
    '',
    'COMPOSITION: characters clearly visible, child-safe, no text in image, inviting atmosphere',
  ].join('\n');
}

export interface GeneratedImage {
  url: string;
  r2Key: string;
  prompt: string;
}

async function runFlux(prompt: string, aspectRatio: '3:4' | '2:3', seed: number): Promise<string> {
  const output = await withRetry(
    async () => {
      const result = await replicate.run('black-forest-labs/flux-schnell', {
        input: {
          prompt,
          aspect_ratio: aspectRatio,
          output_format: 'png',
          output_quality: 95,
          num_outputs: 1,
          num_inference_steps: 4,
          seed,
          disable_safety_checker: false,
        },
      });
      const urls = Array.isArray(result) ? (result as string[]) : [];
      if (!urls[0]) throw new Error('No image returned');
      return urls[0];
    },
    { maxAttempts: 5, timeout: 120_000, delayMs: 5000 }
  );
  return output;
}

export async function generatePageImage(params: {
  bookId: string;
  pageNumber: number;
  totalPages: number;
  sceneDescription: string;
  visualBible?: VisualBible | null;
  targetAge: TargetAge;
  coverStyle: CoverStyle;
}): Promise<GeneratedImage> {
  const prompt = buildImagePrompt(
    params.sceneDescription,
    params.visualBible,
    params.targetAge,
    params.coverStyle,
    params.pageNumber,
    params.totalPages
  );

  const imageUrl = await runFlux(
    `${prompt}\n\nAVOID: ${UNIVERSAL_NEGATIVE_PROMPT}`,
    '3:4',
    params.pageNumber * 42
  );

  const buffer = Buffer.from(await (await fetch(imageUrl)).arrayBuffer());
  const r2Key = `books/${params.bookId}/pages/page-${String(params.pageNumber).padStart(3, '0')}.png`;
  const url = await uploadToR2(r2Key, buffer, 'image/png');

  return { url, r2Key, prompt };
}

export async function generateBookCover(params: {
  bookId: string;
  title: string;
  visualBible?: VisualBible | null;
  targetAge: TargetAge;
  coverStyle: CoverStyle;
}): Promise<GeneratedImage> {
  const stylePrefix = AGE_STYLE_PREFIXES[params.targetAge];
  const descriptor = STYLE_DESCRIPTORS[params.coverStyle];
  const mainChar = params.visualBible?.mainCharacters?.[0]?.description || 'friendly protagonist';

  const prompt = [
    stylePrefix,
    descriptor,
    "masterpiece, children's book cover illustration, bookstore quality",
    `TITLE CONTEXT (do NOT put text in image): "${params.title}"`,
    `MAIN CHARACTER: ${mainChar}`,
    `ART STYLE: ${params.visualBible?.artStyle || descriptor}`,
    `COLOR PALETTE: ${params.visualBible?.colorPalette || 'vibrant warm colors'}`,
    'COMPOSITION: hero centered, inviting expression, magical atmosphere, leave top space for title overlay',
    `AVOID: ${UNIVERSAL_NEGATIVE_PROMPT}`,
  ].join('\n');

  const imageUrl = await runFlux(prompt, '2:3', 1337);

  const buffer = Buffer.from(await (await fetch(imageUrl)).arrayBuffer());
  const r2Key = `books/${params.bookId}/cover.png`;
  const url = await uploadToR2(r2Key, buffer, 'image/png');

  return { url, r2Key, prompt };
}
