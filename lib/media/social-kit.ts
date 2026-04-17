import sharp from 'sharp';
import { uploadToR2 } from './r2-storage';
import { SOCIAL_FORMATS } from '@/types';

export interface SocialAsset {
  platform: keyof typeof SOCIAL_FORMATS;
  url: string;
  r2Key: string;
}

async function fetchBuffer(url: string): Promise<Buffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Fetch failed ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

function titleSvg(title: string, width: number, height: number): Buffer {
  const escaped = title
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
  const fontSize = Math.round(width * 0.06);
  const svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="rgba(0,0,0,0.0)"/>
      <stop offset="60%" stop-color="rgba(0,0,0,0.6)"/>
      <stop offset="100%" stop-color="rgba(0,0,0,0.85)"/>
    </linearGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#g)"/>
  <text x="${width / 2}" y="${height - fontSize * 1.2}"
        text-anchor="middle"
        font-family="Helvetica, Arial, sans-serif"
        font-weight="bold"
        font-size="${fontSize}"
        fill="white"
        style="paint-order: stroke; stroke: rgba(0,0,0,0.6); stroke-width: ${Math.round(fontSize / 20)}px;">${escaped}</text>
</svg>`;
  return Buffer.from(svg);
}

async function compose(
  imageBuffer: Buffer,
  width: number,
  height: number,
  title: string
): Promise<Buffer> {
  const base = await sharp(imageBuffer)
    .resize(width, height, { fit: 'cover', position: 'centre' })
    .toBuffer();
  return sharp(base)
    .composite([{ input: titleSvg(title, width, height), top: 0, left: 0 }])
    .jpeg({ quality: 88 })
    .toBuffer();
}

export async function generateSocialKit(params: {
  bookId: string;
  bookTitle: string;
  coverImageUrl: string;
}): Promise<SocialAsset[]> {
  const source = await fetchBuffer(params.coverImageUrl);
  const out: SocialAsset[] = [];

  for (const [platformKey, dims] of Object.entries(SOCIAL_FORMATS)) {
    const platform = platformKey as keyof typeof SOCIAL_FORMATS;
    const buffer = await compose(source, dims.width, dims.height, params.bookTitle);
    const r2Key = `books/${params.bookId}/social/${platform}.jpg`;
    const url = await uploadToR2(r2Key, buffer, 'image/jpeg');
    out.push({ platform, url, r2Key });
  }

  return out;
}
