import JSZip from 'jszip';
import type { AudioTimestamp, Language } from '@/types';

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function secToSmilClock(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec - h * 3600 - m * 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${s.toFixed(3).padStart(6, '0')}`;
}

async function fetchBinary(url: string): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Fetch failed ${res.status}: ${url}`);
  return new Uint8Array(await res.arrayBuffer());
}

export interface EpubPage {
  pageNumber: number;
  imageUrl?: string | null;
  storyTextDisplay: string;
  audioUrl?: string | null;
  audioTimestamps?: AudioTimestamp[] | null;
}

export interface EpubInput {
  bookId: string;
  title: string;
  author: string;
  language: Language;
  coverUrl?: string | null;
  pages: EpubPage[];
}

export async function generateEpub(input: EpubInput): Promise<Buffer> {
  const zip = new JSZip();
  const uuid = `urn:uuid:${input.bookId}`;
  const now = new Date().toISOString().split('.')[0] + 'Z';

  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });

  zip.file(
    'META-INF/container.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`
  );

  zip.file(
    'OEBPS/css/style.css',
    `body { font-family: Georgia, serif; margin: 1em; line-height: 1.6; color: #15151f; }
h1 { text-align: center; font-size: 1.4em; margin: 0.5em 0 1em; }
img { max-width: 100%; height: auto; display: block; margin: 0 auto; }
.page { padding: 1em 0; }
.story { font-size: 1.1em; margin-top: 1em; }
.story span[data-audio] { display: inline; }
.story span.playing { background: #ffd86b; }
`
  );

  const sortedPages = [...input.pages].sort((a, b) => a.pageNumber - b.pageNumber);

  // Cover
  let coverEntry = '';
  if (input.coverUrl) {
    try {
      const coverBytes = await fetchBinary(input.coverUrl);
      zip.file('OEBPS/images/cover.png', coverBytes);
      coverEntry = '<item id="cover-img" href="images/cover.png" media-type="image/png" properties="cover-image"/>';
      zip.file(
        'OEBPS/cover.xhtml',
        `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="${input.language}">
<head><title>Cover</title><link rel="stylesheet" href="css/style.css"/></head>
<body><section epub:type="cover"><img src="images/cover.png" alt="Cover"/></section></body>
</html>`
      );
    } catch (e) {
      console.warn('[epub] cover skipped', e);
    }
  }

  const manifestItems: string[] = [coverEntry].filter(Boolean);
  const spineItems: string[] = [];
  if (coverEntry) {
    manifestItems.push('<item id="cover" href="cover.xhtml" media-type="application/xhtml+xml"/>');
    spineItems.push('<itemref idref="cover" linear="yes"/>');
  }

  for (const p of sortedPages) {
    const pageId = `p${String(p.pageNumber).padStart(3, '0')}`;
    const imgFilename = `${pageId}.png`;
    const xhtmlFilename = `${pageId}.xhtml`;
    const smilFilename = `${pageId}.smil`;
    const audioFilename = `${pageId}.mp3`;

    if (p.imageUrl) {
      try {
        const bytes = await fetchBinary(p.imageUrl);
        zip.file(`OEBPS/images/${imgFilename}`, bytes);
        manifestItems.push(`<item id="${pageId}-img" href="images/${imgFilename}" media-type="image/png"/>`);
      } catch (e) {
        console.warn(`[epub] image failed page ${p.pageNumber}`, e);
      }
    }

    const timestamps = p.audioTimestamps ?? [];
    const hasAudio = !!p.audioUrl && timestamps.length > 0;

    if (hasAudio && p.audioUrl) {
      try {
        const bytes = await fetchBinary(p.audioUrl);
        zip.file(`OEBPS/audio/${audioFilename}`, bytes);
        manifestItems.push(`<item id="${pageId}-audio" href="audio/${audioFilename}" media-type="audio/mpeg"/>`);
      } catch (e) {
        console.warn(`[epub] audio failed page ${p.pageNumber}`, e);
      }
    }

    const storyWithSpans = timestamps.length
      ? timestamps
          .map((t, i) => `<span id="${pageId}-s${i}" data-audio="${secToSmilClock(t.start)}-${secToSmilClock(t.end)}">${escapeXml(t.text)}</span>`)
          .join(' ')
      : `<span id="${pageId}-s0">${escapeXml(p.storyTextDisplay)}</span>`;

    const xhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="${input.language}">
<head><title>Page ${p.pageNumber}</title><link rel="stylesheet" href="css/style.css"/></head>
<body><section class="page" epub:type="chapter">
${p.imageUrl ? `<img src="images/${imgFilename}" alt="Page ${p.pageNumber}"/>` : ''}
<div class="story">${storyWithSpans}</div>
</section></body></html>`;

    zip.file(`OEBPS/${xhtmlFilename}`, xhtml);
    manifestItems.push(
      `<item id="${pageId}" href="${xhtmlFilename}" media-type="application/xhtml+xml"${hasAudio ? ` media-overlay="${pageId}-smil"` : ''}/>`
    );
    spineItems.push(`<itemref idref="${pageId}" linear="yes"/>`);

    if (hasAudio) {
      const parSeq = timestamps
        .map(
          (t, i) => `    <par id="par-${pageId}-${i}">
      <text src="${xhtmlFilename}#${pageId}-s${i}"/>
      <audio src="audio/${audioFilename}" clipBegin="${secToSmilClock(t.start)}" clipEnd="${secToSmilClock(t.end)}"/>
    </par>`
        )
        .join('\n');

      const smil = `<?xml version="1.0" encoding="UTF-8"?>
<smil xmlns="http://www.w3.org/ns/SMIL" xmlns:epub="http://www.idpf.org/2007/ops" version="3.0">
  <body>
    <seq id="seq-${pageId}" epub:textref="${xhtmlFilename}" epub:type="chapter">
${parSeq}
    </seq>
  </body>
</smil>`;

      zip.file(`OEBPS/${smilFilename}`, smil);
      manifestItems.push(`<item id="${pageId}-smil" href="${smilFilename}" media-type="application/smil+xml"/>`);
    }
  }

  const navLinks = sortedPages
    .map((p) => `<li><a href="p${String(p.pageNumber).padStart(3, '0')}.xhtml">Page ${p.pageNumber}</a></li>`)
    .join('\n');

  const nav = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="${input.language}">
<head><title>Contents</title></head>
<body>
<nav epub:type="toc" id="toc">
  <h1>${escapeXml(input.title)}</h1>
  <ol>${navLinks}</ol>
</nav>
</body></html>`;

  zip.file('OEBPS/nav.xhtml', nav);
  manifestItems.push('<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>');

  const totalDuration = sortedPages.reduce((acc, p) => {
    const last = (p.audioTimestamps ?? []).at(-1);
    return acc + (last?.end ?? 0);
  }, 0);

  const opf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" xml:lang="${input.language}">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="bookid">${uuid}</dc:identifier>
    <dc:title>${escapeXml(input.title)}</dc:title>
    <dc:creator>${escapeXml(input.author)}</dc:creator>
    <dc:language>${input.language}</dc:language>
    <meta property="dcterms:modified">${now}</meta>
    <meta property="media:duration">${secToSmilClock(totalDuration)}</meta>
    <meta property="media:active-class">playing</meta>
  </metadata>
  <manifest>
${manifestItems.join('\n')}
  </manifest>
  <spine>
${spineItems.join('\n')}
  </spine>
</package>`;

  zip.file('OEBPS/content.opf', opf);

  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}
