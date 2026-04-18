import sharp from 'sharp';
import { uploadToR2 } from './r2-storage';
import { SOCIAL_FORMATS, VIDEO_FORMATS } from '@/types';

export interface SocialAsset {
  platform: keyof typeof SOCIAL_FORMATS | keyof typeof VIDEO_FORMATS;
  type: 'image' | 'video';
  url: string;
  r2Key: string;
  label: string;
}

async function fetchBuffer(url: string): Promise<Buffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Fetch failed ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

function escapeXml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function titleSvg(title: string, width: number, height: number): Buffer {
  const escaped = escapeXml(title);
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

function quoteSvg(quote: string, author: string, width: number, height: number, bgColor: string): Buffer {
  const escapedQuote = escapeXml(quote);
  const escapedAuthor = escapeXml(author);
  const fontSize = Math.round(width * 0.05);
  const authorSize = Math.round(width * 0.035);
  const svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${width}" height="${height}" fill="${bgColor}"/>
  <text x="${width * 0.1}" y="${height * 0.35}" width="${width * 0.8}" height="${height * 0.4}"
        font-family="Georgia, serif"
        font-weight="italic"
        font-size="${fontSize}"
        fill="white">
    <tspan x="${width * 0.1}" dy="0">${escapedQuote.slice(0, 40)}</tspan>
    <tspan x="${width * 0.1}" dy="${fontSize * 1.2}">${escapedQuote.slice(40, 80)}</tspan>
    <tspan x="${width * 0.1}" dy="${fontSize * 1.2}">${escapedQuote.slice(80, 120)}</tspan>
  </text>
  <text x="${width * 0.9}" y="${height * 0.85}"
        text-anchor="end"
        font-family="Helvetica, Arial, sans-serif"
        font-size="${authorSize}"
        fill="rgba(255,255,255,0.7)">— ${escapedAuthor}</text>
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

function getPlatformLabel(platform: string): string {
  const labels: Record<string, string> = {
    instagram_post: 'Instagram Post',
    instagram_story: 'Instagram Story',
    facebook_post: 'Facebook Post',
    tiktok_cover: 'TikTok Cover',
    youtube_thumbnail: 'YouTube Thumbnail',
    linkedin: 'LinkedIn Post',
    x_twitter: 'X / Twitter',
    youtube: 'YouTube Video',
    tiktok: 'TikTok Video',
    instagram_square: 'Instagram Square',
  };
  return labels[platform] ?? platform;
}

export async function generateSocialKit(params: {
  bookId: string;
  bookTitle: string;
  coverImageUrl: string;
  quote?: string;
  author?: string;
}): Promise<SocialAsset[]> {
  const source = await fetchBuffer(params.coverImageUrl);
  const out: SocialAsset[] = [];

  for (const [platformKey, dims] of Object.entries(SOCIAL_FORMATS)) {
    const platform = platformKey as keyof typeof SOCIAL_FORMATS;
    const buffer = await compose(source, dims.width, dims.height, params.bookTitle);
    const r2Key = `books/${params.bookId}/social/${platform}.jpg`;
    const url = await uploadToR2(r2Key, buffer, 'image/jpeg');
    out.push({ platform, type: 'image', url, r2Key, label: getPlatformLabel(platform) });
  }

  if (params.quote && params.author) {
    const quoteColors = ['#E1306C', '#8B5CF6', '#F59E0B', '#10B981'];
    let colorIdx = 0;
    for (const [platformKey, dims] of Object.entries(SOCIAL_FORMATS)) {
      if (['instagram_post', 'instagram_story', 'tiktok_cover'].includes(platformKey)) {
        const platform = platformKey as keyof typeof SOCIAL_FORMATS;
        const buffer = await sharp(source)
          .resize(dims.width, dims.height, { fit: 'cover', position: 'centre' })
          .blur(80)
          .toBuffer();
        const quoted = await sharp(buffer)
          .composite([{
            input: quoteSvg(params.quote, params.author, dims.width, dims.height, quoteColors[colorIdx % quoteColors.length]),
            top: 0, left: 0
          }])
          .jpeg({ quality: 85 })
          .toBuffer();
        const r2Key = `books/${params.bookId}/social/${platform}-quote.jpg`;
        const url = await uploadToR2(r2Key, quoted, 'image/jpeg');
        out.push({ platform: platform as SocialAsset['platform'], type: 'image', url, r2Key, label: `${getPlatformLabel(platform)} Quote` });
        colorIdx++;
      }
    }
  }

  return out;
}

export interface SocialPreview {
  platform: string;
  label: string;
  width: number;
  height: number;
  previewUrl: string | null;
}

export async function generateSocialPreview(params: {
  bookId: string;
  bookTitle: string;
  coverImageUrl: string;
  platforms: string[];
}): Promise<SocialPreview[]> {
  const source = await fetchBuffer(params.coverImageUrl);
  const out: SocialPreview[] = [];

  for (const platform of params.platforms) {
    const dims = SOCIAL_FORMATS[platform as keyof typeof SOCIAL_FORMATS];
    if (!dims) continue;
    
    try {
      const buffer = await compose(source, 400, Math.round(400 * dims.height / dims.width), params.bookTitle);
      const r2Key = `books/${params.bookId}/social/preview/${platform}.jpg`;
      const previewUrl = await uploadToR2(r2Key, buffer, 'image/jpeg');
      out.push({
        platform,
        label: getPlatformLabel(platform),
        width: dims.width,
        height: dims.height,
        previewUrl,
      });
    } catch (err) {
      console.error(`[social-kit] preview ${platform}:`, err);
    }
  }

  return out;
}
