import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { GAMES } from '../data/games.js';
import { assetUrl } from './site-config.mjs';

const designDir = new URL('./game-cover-designs/', import.meta.url);
const assetDir = new URL('../assets/images/games/covers/', import.meta.url);
const curated = new Map([
  ['an-phieu-du', '../an-phieu-du/cover.webp'],
  ['hung-mua', 'hung-mua.svg'],
  ['keo-co', 'keo-co.svg'],
  ['noi-cap', 'noi-cap.svg'],
]);
const designs = new Map();
const preview = process.argv.includes('--preview');
const check = process.argv.includes('--check');

for (const file of readdirSync(designDir).filter(name => name.endsWith('.mjs')).sort()) {
  const { default: batch } = await import(new URL(file, designDir));
  if (!batch && preview) continue;
  if (!batch) throw new Error(`Missing default export in ${file}`);
  for (const [id, cover] of Object.entries(batch)) {
    if (designs.has(id) || curated.has(id) || !GAMES.some(game => game.id === id)) {
      throw new Error(`Invalid or duplicate cover ID: ${id} (${file})`);
    }
    if ((cover.raster !== undefined && typeof cover.raster !== 'boolean') ||
        cover.palette?.length !== 5 || !cover.palette.every(hex => /^#[0-9a-f]{6}$/i.test(hex)) ||
        typeof cover.art !== 'string' || !cover.art.trim() ||
        /<(?:script|foreignObject|image)\b|\bon\w+\s*=|\b(?:href|src)\s*=\s*["'](?!#)/i.test(cover.art)) {
      throw new Error(`Cover ${id} must be a self-contained SVG fragment and five hex colors`);
    }
    designs.set(id, cover);
  }
}

const missing = GAMES.filter(game => !curated.has(game.id) && !designs.has(game.id));
if (missing.length && (!preview || check)) {
  throw new Error(`No art for ${missing.map(game => game.id).join(', ')}`);
}

function illustration({ palette: [skyLight, skyDark, surfaceLight, surfaceDark, accent], art }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
  <defs>
    <radialGradient id="cover-glow" cx=".51" cy=".39" r=".72"><stop stop-color="${skyLight}"/><stop offset="1" stop-color="${skyDark}"/></radialGradient>
    <linearGradient id="cover-ground" x2="0" y2="1"><stop stop-color="${surfaceLight}"/><stop offset="1" stop-color="${surfaceDark}"/></linearGradient>
    <pattern id="cover-grain" width="53" height="39" patternUnits="userSpaceOnUse"><circle cx="9" cy="8" r="1" fill="#fff"/><circle cx="31" cy="29" r=".6" fill="#fff"/><circle cx="17" cy="23" r=".9" fill="#171b38"/></pattern>
    <filter id="shadow" x="-50%" y="-65%" width="200%" height="240%" color-interpolation-filters="sRGB"><feDropShadow dx="0" dy="9" stdDeviation="10" flood-color="#20192c" flood-opacity=".46"/></filter>
  </defs>
  <rect width="640" height="360" fill="url(#cover-glow)"/>
  <path d="M0 221q138-42 292-19t348 12v146H0z" fill="url(#cover-ground)" opacity=".78"/>
  <path d="M0 261q138-27 286-21t354 9M0 327q141-27 300-24t340 12" fill="none" stroke="${accent}" stroke-opacity=".18" stroke-width="2"/>
  <path d="M39 82q5 12 17 15-12 4-17 16-3-12-16-16 13-3 16-15zm561 48q3 8 11 10-8 2-11 10-2-8-10-10 8-2 10-10z" fill="${accent}" opacity=".4"/>
  <rect width="640" height="360" fill="url(#cover-grain)" opacity=".15"/>
  ${art.trim().replace(/[ \t]+$/gm, '')}
</svg>
`;
}

function output(url, content) {
  if (check) {
    if (readFileSync(url, 'utf8') !== content) throw new Error(`Stale generated file ${url.pathname}`);
  } else writeFileSync(url, content);
}

// Covers live in the private R2 bucket; assets/images is only a local
// staging area (gitignored) for files waiting to be uploaded.
if (!check) mkdirSync(assetDir, { recursive: true });
const rasterHashes = JSON.parse(readFileSync(
  new URL('./game-cover-designs/raster-cover-hashes.json', import.meta.url), 'utf8'));
const published = new Map();
for (const [id, cover] of designs) {
  const asset = illustration(cover);
  if (!check) output(new URL(`${id}.svg`, assetDir), asset);
  // Curated WebP overrides keep the generated SVG as a fallback/reference.
  const file = `${id}.${cover.raster ? 'webp' : 'svg'}`;
  let version;
  if (cover.raster) {
    const local = new URL(file, assetDir);
    if (existsSync(local)) {
      const bytes = readFileSync(local);
      if (bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WEBP') {
        throw new Error(`Invalid WebP cover: ${file}`);
      }
      version = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
    } else {
      version = rasterHashes[file];
      if (!version) throw new Error(`Missing raster cover hash: ${file}`);
    }
  } else {
    version = createHash('sha256').update(asset).digest('hex').slice(0, 12);
  }
  published.set(id, `${file}?v=${version}`);
}
if (!preview) {
  const css = GAMES.filter(game => designs.has(game.id)).map(({ id, href }) =>
    `:is(.game-thumb[data-cover-id="${id}"], .game-card[href="${href}"] > .game-thumb) { --game-cover-art: url("${assetUrl(`assets/images/games/covers/${published.get(id)}`)}"); }`
  ).join('\n');
  output(new URL('../assets/styles/illustrated-covers.css', import.meta.url),
    `/* GENERATED by npm run build:cover-art. Edit scripts/game-cover-designs/*.mjs. */\n.game-thumb { isolation: isolate; }\n.game-thumb::after { content: ""; position: absolute; inset: 0; z-index: 10; pointer-events: none; background: var(--game-cover-art, none) center / cover no-repeat; }\n${css}\n`);
}
console.log(`Game art: ${designs.size} generated designs, ${curated.size} curated covers, ${missing.length} not yet present.`);
