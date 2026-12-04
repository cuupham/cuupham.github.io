// Pre-render actual per-story crawler metadata; no crawler JavaScript required.
import { readFile, writeFile } from 'node:fs/promises';
import { STORIES } from '../../data/stories.js';
import { artworkSrcset, STORY_HEADER_SIZES } from '../../src/features/novel/artwork.js';
const escape = s => s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const shell = await readFile(new URL('../../truyen/story.html', import.meta.url), 'utf8');
for (const s of STORIES.filter(s=>s.trangChiTiet && s.biaMeta)) {
 const url = `https://cuupham.github.io/${s.trangChiTiet}`;
 let html=shell.replace('<body>',`<body data-story-id="${escape(s.id)}">`)
  .replace(/<title>.*?<\/title>/,`<title>${escape(s.tieuDe)} — Tobirift</title>`)
  .replace(/(<meta name="description" content=")[^"]*/,`$1${escape(s.tomTat)}`)
  .replace(/(<meta property="og:title" content=")[^"]*/,`$1${escape(s.tieuDe)} — Tobirift`)
  .replace(/(<meta property="og:description" content=")[^"]*/,`$1${escape(s.tomTat)}`)
  .replace(/(<meta property="og:image" content=")[^"]*/,`$1https://cuupham.github.io/${s.bia}`)
  .replace(/(<meta property="og:image:width" content=")[^"]*/,`$1${s.biaMeta.width}`)
  .replace(/(<meta property="og:image:height" content=")[^"]*/,`$1${s.biaMeta.height}`)
  .replace(/(<meta property="og:url" content=")[^"]*/,`$1${url}`)
  .replace('</head>',`  <link rel="canonical" href="${url}">\n</head>`);
 if (s.anhDauTrang) {
  const preload = `  <link rel="preload" as="image" imagesrcset="${escape(artworkSrcset(s.anhDauTrang))}" imagesizes="${STORY_HEADER_SIZES}" fetchpriority="high">\n`;
  html = html.replace('  <script>', () => preload + '  <script>');
 }
 await writeFile(new URL(`../../${s.trangChiTiet}`,import.meta.url),html);
}
