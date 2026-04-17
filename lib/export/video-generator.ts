import ffmpeg from 'fluent-ffmpeg';
import ffmpegPath from 'ffmpeg-static';
import * as fs from 'fs/promises';
import * as fsSync from 'fs';
import * as path from 'path';
import * as os from 'os';
import { uploadToR2 } from '@/lib/media/r2-storage';
import { VIDEO_EXPORT_FORMATS, type VideoExportFormat } from './formats';
import type { Language } from '@/types';

if (ffmpegPath) ffmpeg.setFfmpegPath(ffmpegPath as unknown as string);

async function downloadToTemp(url: string, filename: string): Promise<string> {
  const filepath = path.join(os.tmpdir(), filename);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Fetch ${url} failed ${res.status}`);
  await fs.writeFile(filepath, Buffer.from(await res.arrayBuffer()));
  return filepath;
}

export interface VideoPageInput {
  imageUrl: string;
  audioUrl: string;
  audioDuration: number;
}

export interface VideoInput {
  bookId: string;
  pages: VideoPageInput[];
  language: Language;
  format: VideoExportFormat;
}

export async function generateBookVideo(input: VideoInput): Promise<Buffer> {
  if (!ffmpegPath) throw new Error('ffmpeg binary not available in this environment');
  const fmt = VIDEO_EXPORT_FORMATS[input.format];
  const sessionId = `${input.bookId}-${input.language}-${input.format}-${Date.now()}`;
  const tmpDir = os.tmpdir();

  const imageFiles: string[] = [];
  const audioFiles: string[] = [];
  const durations: number[] = [];

  try {
    for (let i = 0; i < input.pages.length; i++) {
      const p = input.pages[i];
      imageFiles.push(await downloadToTemp(p.imageUrl, `${sessionId}-img-${i}.png`));
      audioFiles.push(await downloadToTemp(p.audioUrl, `${sessionId}-aud-${i}.mp3`));
      durations.push(Math.max(1, p.audioDuration) + 0.3);
    }

    const concatText = imageFiles
      .map((img, i) => `file '${img.replace(/'/g, "'\\''")}'\nduration ${durations[i]}`)
      .join('\n') + `\nfile '${imageFiles[imageFiles.length - 1].replace(/'/g, "'\\''")}'`;
    const concatFile = path.join(tmpDir, `${sessionId}-concat.txt`);
    await fs.writeFile(concatFile, concatText);

    const concatAudio = path.join(tmpDir, `${sessionId}-audio.mp3`);
    await new Promise<void>((resolve, reject) => {
      const cmd = ffmpeg();
      audioFiles.forEach((f) => cmd.input(f));
      cmd
        .complexFilter([
          `${audioFiles.map((_, i) => `[${i}:a]`).join('')}concat=n=${audioFiles.length}:v=0:a=1[aout]`,
        ])
        .outputOptions(['-map [aout]', '-y'])
        .output(concatAudio)
        .on('end', () => resolve())
        .on('error', reject)
        .run();
    });

    const outputPath = path.join(tmpDir, `${sessionId}.mp4`);
    await new Promise<void>((resolve, reject) => {
      ffmpeg()
        .input(concatFile)
        .inputOptions(['-f concat', '-safe 0'])
        .input(concatAudio)
        .complexFilter([
          `[0:v]scale=${fmt.width}:${fmt.height}:force_original_aspect_ratio=decrease,` +
            `pad=${fmt.width}:${fmt.height}:(ow-iw)/2:(oh-ih)/2:color=0x1a1a2e,fps=25[vout]`,
        ])
        .outputOptions([
          '-map [vout]',
          '-map 1:a',
          '-c:v libx264',
          '-preset medium',
          '-crf 23',
          '-c:a aac',
          '-b:a 192k',
          '-shortest',
          '-movflags +faststart',
          '-y',
        ])
        .output(outputPath)
        .on('end', () => resolve())
        .on('error', reject)
        .run();
    });

    const videoBuffer = await fs.readFile(outputPath);
    const r2Key = `books/${input.bookId}/exports/${input.format}_${input.language}.mp4`;
    await uploadToR2(r2Key, videoBuffer, 'video/mp4');
    return videoBuffer;
  } finally {
    const cleanup = [...imageFiles, ...audioFiles];
    await Promise.all(
      cleanup.map((f) => fs.unlink(f).catch(() => {}))
    );
    const also = [
      path.join(tmpDir, `${sessionId}-concat.txt`),
      path.join(tmpDir, `${sessionId}-audio.mp3`),
      path.join(tmpDir, `${sessionId}.mp4`),
    ];
    for (const f of also) {
      if (fsSync.existsSync(f)) await fs.unlink(f).catch(() => {});
    }
  }
}
