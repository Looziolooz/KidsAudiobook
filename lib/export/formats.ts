export const PDF_FORMATS = {
  pdf_small: {
    label: 'Small (6×9")',
    widthPt: 432,
    heightPt: 648,
    bleedPt: 9,
    marginInnerPt: 36,
    marginOuterPt: 27,
    kdpTrim: '6 x 9 inches',
    bestFor: 'Chapter books, early readers',
  },
  pdf_medium: {
    label: 'Medium Square (8.5×8.5")',
    widthPt: 612,
    heightPt: 612,
    bleedPt: 9,
    marginInnerPt: 36,
    marginOuterPt: 27,
    kdpTrim: '8.5 x 8.5 inches',
    bestFor: 'Picture books — RECOMMENDED',
  },
  pdf_large: {
    label: 'Large (8.5×11")',
    widthPt: 612,
    heightPt: 792,
    bleedPt: 9,
    marginInnerPt: 36,
    marginOuterPt: 27,
    kdpTrim: '8.5 x 11 inches',
    bestFor: 'Large format activity books',
  },
} as const;

export type PdfFormat = keyof typeof PDF_FORMATS;

export const VIDEO_EXPORT_FORMATS = {
  video_youtube:  { width: 1920, height: 1080, label: 'YouTube / Landscape' },
  video_tiktok:   { width: 1080, height: 1920, label: 'TikTok / Reels' },
  video_instagram:{ width: 1080, height: 1080, label: 'Instagram Square' },
} as const;

export type VideoExportFormat = keyof typeof VIDEO_EXPORT_FORMATS;
