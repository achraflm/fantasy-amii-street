// Génère les icônes de la PWA à partir d'un SVG : `node scripts/make-icons.mjs`
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const jersey = `
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0.1" stop-color="#ff3eb5"/><stop offset="0.5" stop-color="#ff8f5a"/><stop offset="0.85" stop-color="#f6e92e"/>
    </linearGradient>
  </defs>
  <g transform="rotate(-6 32 32)">
    <path d="M21 5 9 12 2 27l11 5 1-4v29a2 2 0 0 0 2 2h32a2 2 0 0 0 2-2V28l1 4 11-5-7-15-12-7c-3 5-17 5-22 0Z"
      fill="#fff" stroke="#fff" stroke-width="7" stroke-linejoin="round" transform="translate(1.2 1.6)"/>
    <path d="M21 5 9 12 2 27l11 5 1-4v29a2 2 0 0 0 2 2h32a2 2 0 0 0 2-2V28l1 4 11-5-7-15-12-7c-3 5-17 5-22 0Z"
      fill="url(#g)" stroke="#000" stroke-width="3.500" stroke-linejoin="round"/>
    <path d="M21 5c5 5 17 5 22 0" fill="none" stroke="#000" stroke-width="3.500" stroke-linecap="round"/>
    <path d="M26 30h12M26 30l-2 16h16l-2-16" fill="none" stroke="#000" stroke-width="0" />
    <text x="32" y="46" text-anchor="middle" font-size="20" font-weight="900" font-family="Arial Black, Arial, sans-serif" fill="#000">5</text>
  </g>`;

// `pad` : marge autour du maillot (plus grande pour l'icône « maskable »)
const svg = (pad) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" fill="#1c1c1f"/>
  <path d="M-4 52 30 70M40 -6 70 12" stroke="#ff3eb5" stroke-width="5" stroke-linecap="round" opacity="0.9"/>
  <g transform="translate(${pad} ${pad}) scale(${(64 - 2 * pad) / 64})">${jersey}</g>
</svg>`;

await mkdir("public/icons", { recursive: true });
await writeFile("public/icons/icon.svg", svg(9));
const png = (pad, size, name) => sharp(Buffer.from(svg(pad)), { density: 600 }).resize(size, size).png().toFile(`public/icons/${name}`);
await Promise.all([
  png(9, 192, "icon-192.png"),
  png(9, 512, "icon-512.png"),
  png(15, 512, "icon-maskable-512.png"),
  png(9, 180, "apple-touch-icon.png"),
]);
console.log("Icônes générées dans public/icons");
