import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import sharp from 'sharp';
import { PDF_FORMATS, type PdfFormat } from './formats';
import type { Language, TargetAge } from '@/types';

const FONT_SIZES: Record<TargetAge, { title: number; body: number; pageNum: number }> = {
  '3-5': { title: 36, body: 24, pageNum: 11 },
  '5-7': { title: 30, body: 20, pageNum: 11 },
  '7-9': { title: 28, body: 16, pageNum: 11 },
  '9-12': { title: 24, body: 14, pageNum: 10 },
};

async function fetchImageBytes(url: string): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Image fetch failed ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const png = await sharp(buf).png().toBuffer();
  return new Uint8Array(png);
}

export interface PdfBookInput {
  title: string;
  author: string;
  targetAge: TargetAge;
  coverUrl?: string | null;
  pages: Array<{
    pageNumber: number;
    imageUrl?: string | null;
    storyTextDisplay: string;
  }>;
  language: Language;
  format: PdfFormat;
}

export async function generateKDPPdf(input: PdfBookInput): Promise<Buffer> {
  const fmt = PDF_FORMATS[input.format];
  const sizes = FONT_SIZES[input.targetAge];
  const sortedPages = [...input.pages].sort((a, b) => a.pageNumber - b.pageNumber);

  const pdf = await PDFDocument.create();
  pdf.setTitle(input.title);
  pdf.setAuthor(input.author);
  pdf.setCreationDate(new Date());
  pdf.setLanguage(input.language);

  const pageW = fmt.widthPt + fmt.bleedPt * 2;
  const pageH = fmt.heightPt + fmt.bleedPt * 2;

  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  // Cover
  const coverPage = pdf.addPage([pageW, pageH]);
  if (input.coverUrl) {
    try {
      const bytes = await fetchImageBytes(input.coverUrl);
      const img = await pdf.embedPng(bytes);
      coverPage.drawImage(img, { x: 0, y: 0, width: pageW, height: pageH });
    } catch (e) {
      console.warn('[pdf] cover embed failed', e);
    }
  }
  const titleW = bold.widthOfTextAtSize(input.title, sizes.title);
  coverPage.drawRectangle({
    x: 0,
    y: 0,
    width: pageW,
    height: pageH * 0.22,
    color: rgb(0, 0, 0),
    opacity: 0.4,
  });
  coverPage.drawText(input.title, {
    x: (pageW - titleW) / 2,
    y: pageH * 0.08,
    size: sizes.title,
    font: bold,
    color: rgb(1, 1, 1),
  });

  // Title page
  const titlePage = pdf.addPage([pageW, pageH]);
  titlePage.drawText(input.title, {
    x: (pageW - bold.widthOfTextAtSize(input.title, sizes.title + 4)) / 2,
    y: pageH * 0.65,
    size: sizes.title + 4,
    font: bold,
    color: rgb(0.15, 0.15, 0.2),
  });
  titlePage.drawText(`by ${input.author}`, {
    x: (pageW - regular.widthOfTextAtSize(`by ${input.author}`, sizes.body)) / 2,
    y: pageH * 0.55,
    size: sizes.body,
    font: regular,
    color: rgb(0.35, 0.35, 0.4),
  });

  // Copyright
  const copyrightPage = pdf.addPage([pageW, pageH]);
  const year = new Date().getFullYear();
  const copyText = [
    `Copyright © ${year} ${input.author}`,
    'All rights reserved.',
    `Language: ${input.language.toUpperCase()}`,
    `Generated with KidsAudiobook Generator`,
  ];
  copyText.forEach((line, i) => {
    copyrightPage.drawText(line, {
      x: fmt.bleedPt + fmt.marginInnerPt,
      y: pageH * 0.25 - i * (sizes.pageNum + 4),
      size: sizes.pageNum,
      font: regular,
      color: rgb(0.4, 0.4, 0.45),
    });
  });

  // Story pages
  for (let i = 0; i < sortedPages.length; i++) {
    const p = sortedPages[i];
    const isEvenPage = (i + 4) % 2 === 0;
    const page = pdf.addPage([pageW, pageH]);

    const imgAreaHeight = pageH * 0.6;
    if (p.imageUrl) {
      try {
        const bytes = await fetchImageBytes(p.imageUrl);
        const img = await pdf.embedPng(bytes);
        const dims = img.scale(1);
        const scale = Math.min(pageW / dims.width, imgAreaHeight / dims.height);
        const w = dims.width * scale;
        const h = dims.height * scale;
        page.drawImage(img, {
          x: (pageW - w) / 2,
          y: pageH - h - fmt.bleedPt,
          width: w,
          height: h,
        });
      } catch (e) {
        console.warn(`[pdf] page ${p.pageNumber} image failed`, e);
      }
    }

    const textY = pageH * 0.35;
    const textX = fmt.bleedPt + (isEvenPage ? fmt.marginInnerPt : fmt.marginOuterPt);
    const textW = fmt.widthPt - fmt.marginInnerPt - fmt.marginOuterPt;

    const words = (p.storyTextDisplay || '').replace(/\n/g, ' ').split(' ').filter(Boolean);
    let line = '';
    let lineY = textY;
    const lineH = sizes.body * 1.6;

    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (regular.widthOfTextAtSize(test, sizes.body) > textW && line) {
        page.drawText(line, { x: textX, y: lineY, size: sizes.body, font: regular, color: rgb(0.1, 0.1, 0.15) });
        lineY -= lineH;
        line = word;
      } else {
        line = test;
      }
    }
    if (line) {
      page.drawText(line, { x: textX, y: lineY, size: sizes.body, font: regular, color: rgb(0.1, 0.1, 0.15) });
    }

    const pageNumStr = String(i + 1);
    const pageNumX = isEvenPage
      ? fmt.bleedPt + fmt.marginOuterPt
      : pageW - fmt.bleedPt - fmt.marginOuterPt - regular.widthOfTextAtSize(pageNumStr, sizes.pageNum);
    page.drawText(pageNumStr, {
      x: pageNumX,
      y: fmt.bleedPt + 18,
      size: sizes.pageNum,
      font: regular,
      color: rgb(0.55, 0.55, 0.6),
    });
  }

  pdf.addPage([pageW, pageH]);

  const bytes = await pdf.save();
  return Buffer.from(bytes);
}
