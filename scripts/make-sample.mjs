// Builds the site's sample pair with the same crop math the tool runs:
//   1. sample-source.jpg — a scenic image a visitor might bring (no text, no
//      logo; the site itself made it, so the credit in lib/ui-strings.ts is
//      honest: free to use, no attribution required).
//   2. sample-circle.png — the tool's real output for that input: cover-fit
//      centre crop to a square, circular clip, transparent corners, 1024 px.
// Run: node scripts/make-sample.mjs
import sharp from "sharp";
import { mkdirSync } from "node:fs";

const OUT = "public/images";
mkdirSync(OUT, { recursive: true });

// ---------- 1. The source image: a dusk mountain lake, drawn as SVG layers ----------
const W = 1600;
const H = 1200;
const sky = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1d3a52"/>
      <stop offset="0.45" stop-color="#3d6274"/>
      <stop offset="0.62" stop-color="#c98d5e"/>
      <stop offset="0.72" stop-color="#e8b07a"/>
    </linearGradient>
    <linearGradient id="water" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#e8b07a"/>
      <stop offset="0.18" stop-color="#7a8fa0"/>
      <stop offset="1" stop-color="#16293c"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.62" cy="0.585" r="0.28">
      <stop offset="0" stop-color="#f6d9a0" stop-opacity="0.9"/>
      <stop offset="1" stop-color="#f6d9a0" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="vignette" cx="0.5" cy="0.5" r="0.75">
      <stop offset="0.6" stop-color="#000000" stop-opacity="0"/>
      <stop offset="1" stop-color="#0a1622" stop-opacity="0.35"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H * 0.62}" fill="url(#sky)"/>
  <circle cx="${W * 0.62}" cy="${H * 0.585}" r="86" fill="#f2d29b"/>
  <rect x="0" y="${H * 0.62}" width="${W}" height="${H * 0.38}" fill="url(#water)"/>
  <rect width="${W}" height="${H}" fill="url(#glow)"/>
  <!-- far range -->
  <path d="M0 ${H * 0.585} L ${W * 0.14} ${H * 0.40} L ${W * 0.24} ${H * 0.50} L ${W * 0.33} ${H * 0.42} L ${W * 0.42} ${H * 0.585} Z" fill="#54708a" opacity="0.9"/>
  <path d="M ${W * 0.38} ${H * 0.585} L ${W * 0.52} ${H * 0.36} L ${W * 0.60} ${H * 0.46} L ${W * 0.68} ${H * 0.40} L ${W * 0.80} ${H * 0.585} Z" fill="#3d566e" opacity="0.95"/>
  <path d="M ${W * 0.70} ${H * 0.585} L ${W * 0.84} ${H * 0.44} L ${W * 0.93} ${H * 0.52} L ${W} ${H * 0.47} L ${W} ${H * 0.585} Z" fill="#54708a" opacity="0.85"/>
  <!-- near shore -->
  <path d="M0 ${H * 0.62} L ${W * 0.18} ${H * 0.555} L ${W * 0.30} ${H * 0.62} Z" fill="#1d2f3f"/>
  <path d="M ${W * 0.78} ${H * 0.62} L ${W * 0.90} ${H * 0.565} L ${W} ${H * 0.60} L ${W} ${H * 0.62} Z" fill="#1d2f3f"/>
  <!-- reflection -->
  <rect x="${W * 0.62 - 46}" y="${H * 0.62}" width="92" height="${H * 0.16}" fill="#f2d29b" opacity="0.28"/>
  <g stroke="#f2d29b" stroke-width="3" opacity="0.35">
    <line x1="${W * 0.2}" y1="${H * 0.68}" x2="${W * 0.45}" y2="${H * 0.68}"/>
    <line x1="${W * 0.55}" y1="${H * 0.74}" x2="${W * 0.9}" y2="${H * 0.74}"/>
    <line x1="${W * 0.3}" y1="${H * 0.82}" x2="${W * 0.62}" y2="${H * 0.82}"/>
  </g>
  <rect width="${W}" height="${H}" fill="url(#vignette)"/>
</svg>`;

const source = await sharp(Buffer.from(sky)).jpeg({ quality: 84 }).toBuffer();
await sharp(source).toFile(`${OUT}/sample-source.jpg`);

// ---------- 2. The tool's real output: cover centre crop, circle clip ----------
// Same math as the tool: the image is scaled so it covers a square, centred,
// then clipped to the inscribed circle. Outside the circle: transparent.
const S = 1024;
const R = S / 2;
const mask = `<svg width="${S}" height="${S}" viewBox="0 0 ${S} ${S}" xmlns="http://www.w3.org/2000/svg">
  <circle cx="${R}" cy="${R}" r="${R}" fill="#fff"/>
</svg>`;
const circle = await sharp(`${OUT}/sample-source.jpg`)
  .resize(S, S, { fit: "cover", position: "centre" })
  .composite([{ input: Buffer.from(mask), blend: "dest-in" }])
  .png({ compressionLevel: 9 })
  .toFile(`${OUT}/sample-circle.png`);

console.log("source bytes:", (await sharp(source).metadata()).size ?? "n/a");
console.log("circle done:", circle.width, "x", circle.height);
