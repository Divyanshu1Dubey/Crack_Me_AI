#!/usr/bin/env node
/**
 * Google Play store graphics (docs/mobile/PLAY_STORE_GUIDE.md):
 *   docs/mobile/assets/feature-graphic-1024x500.png   the feature graphic (1024 x 500, 24-bit PNG, no alpha)
 *   docs/mobile/assets/icon-512.png                   the app icon (512 x 512 PNG), from public/brand/icon-512.png
 *
 * Run from frontend/:  node scripts/generate-play-assets.mjs
 */
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(FRONTEND, '..', 'docs', 'mobile', 'assets');
const ICON = path.join(FRONTEND, 'public', 'brand', 'icon-512.png');

mkdirSync(OUT, { recursive: true });

const WIDTH = 1024;
const HEIGHT = 500;
const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0284c7"/>
      <stop offset="55%" stop-color="#4f46e5"/>
      <stop offset="100%" stop-color="#7c3aed"/>
    </linearGradient>
  </defs>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#bg)"/>
  <circle cx="900" cy="80" r="160" fill="#ffffff" opacity="0.06"/>
  <circle cx="980" cy="460" r="120" fill="#ffffff" opacity="0.05"/>
  <rect x="64" y="130" width="240" height="240" rx="48" fill="#ffffff"/>
  <text x="352" y="205" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="64" font-weight="800" fill="#ffffff">CrackCMS</text>
  <text x="352" y="258" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="30" font-weight="600" fill="#e0f2fe">Medical exam prep with an AI tutor</text>
  <text x="352" y="318" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="24" fill="#ffffff" opacity="0.92">UPSC CMS · NEET PG · INI-CET · FMGE</text>
  <text x="352" y="352" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="24" fill="#ffffff" opacity="0.92">MBBS · Nursing officer · BCBR</text>
  <text x="352" y="410" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="22" font-weight="600" fill="#fde68a">Question banks · Full mocks · Practice tests</text>
</svg>`;

const icon = await sharp(ICON).resize(208, 208).png().toBuffer();
await sharp(Buffer.from(svg))
    .composite([{ input: icon, left: 80, top: 146 }])
    .flatten({ background: '#0284c7' })
    .removeAlpha()
    .png()
    .toFile(path.join(OUT, 'feature-graphic-1024x500.png'));

// Google Play: 32-bit PNG with alpha, 512 x 512, at most 1 MB.
await sharp(readFileSync(ICON)).resize(512, 512).ensureAlpha().png().toFile(path.join(OUT, 'icon-512.png'));

console.log(`Wrote ${path.relative(FRONTEND, OUT)}/feature-graphic-1024x500.png and icon-512.png`);
