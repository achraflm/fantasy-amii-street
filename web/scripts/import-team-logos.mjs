// Prépare les logos officiels des équipes pour l'app :
//   node scripts/import-team-logos.mjs [dossier source]
// Chaque PNG est rogné, réduit à 256 px, converti en WebP dans public/teams/<sigle>.webp,
// et ses deux couleurs dominantes sont affichées (à reporter dans src/lib/demo.ts pour les maillots).
import { mkdir, readdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const SOURCE = process.argv[2] ?? "../teams/teams";
const OUT = "public/teams";

// nom du fichier fourni (sans extension, en minuscules) -> sigle de l'équipe
const FILES = {
  "3na wdir dhna": "3WD", "666": "666", "7m7": "7M7", "anassi": "ANA", "atheletico five": "ATH", "azzuri": "AZZ",
  "bajjo": "BAJ", "bananito": "BAN", "bennaya fc": "BNA", "blues fc": "BLU", "cazadores f.c": "CAZ", "celtic": "CEL",
  "dfe3 lkeroussa": "DFK", "eagles": "EGL", "elite xi": "ELI", "fc proctor": "PRO", "fcb": "FCB", "fc halazon": "HAL",
  "fc oxford": "OXF", "fc wagande": "WAG", "fc zwafria": "ZWA", "itihad chlou7": "ITC", "khfaf draf": "KHD",
  "lazarus": "LAZ", "lfer9a lcasawya": "FRC", "lkerwa 07": "LK7", "loci causa": "LOC", "mogador 212": "MOG",
  "slak fc": "SLK", "tazz fc": "TAZ", "ytoub": "YTB", "fc nexus": "NEX",
};

const hex = (c) => "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();

// Même méthode que src/lib/image.ts : couleurs les plus présentes, les teintes vives comptent davantage.
function dominantColors(pixels) {
  const buckets = new Map();
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 160) continue;
    const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
    const max = Math.max(r, g, b);
    const saturation = max === 0 ? 0 : (max - Math.min(r, g, b)) / max;
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
    const bucket = buckets.get(key) ?? { weight: 0, r: 0, g: 0, b: 0, n: 0 };
    bucket.weight += 0.25 + saturation;
    bucket.r += r; bucket.g += g; bucket.b += b; bucket.n++;
    buckets.set(key, bucket);
  }
  const ranked = [...buckets.values()].sort((a, b) => b.weight - a.weight).map((c) => [Math.round(c.r / c.n), Math.round(c.g / c.n), Math.round(c.b / c.n)]);
  const first = ranked[0];
  const distance = (c) => Math.abs(c[0] - first[0]) + Math.abs(c[1] - first[1]) + Math.abs(c[2] - first[2]);
  const second = ranked.find((c) => distance(c) > 150) ?? (first[0] + first[1] + first[2] > 380 ? [20, 20, 20] : [255, 255, 255]);
  return [hex(first), hex(second)];
}

await mkdir(OUT, { recursive: true });
const done = [];
for (const file of (await readdir(SOURCE)).sort()) {
  const key = path.parse(file).name.toLowerCase();
  const short = FILES[key];
  if (!short) {
    console.warn(`Ignoré (équipe inconnue) : ${file}`);
    continue;
  }
  const logo = sharp(path.join(SOURCE, file)).trim({ threshold: 10 }).resize(256, 256, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } });
  await logo.clone().webp({ quality: 90, alphaQuality: 95 }).toFile(`${OUT}/${short.toLowerCase()}.webp`);
  const raw = await logo.clone().resize(96, 96).ensureAlpha().raw().toBuffer();
  const colors = dominantColors(raw);
  done.push({ short, file, colors });
  console.log(short.padEnd(4), colors.join(" "), " <-", file);
}

// Planche de contrôle : tous les logos côte à côte, avec leurs deux couleurs.
const cell = 150;
const cols = 8;
const rows = Math.ceil(done.length / cols);
const composites = [];
for (const [i, t] of done.entries()) {
  const x = (i % cols) * cell;
  const y = Math.floor(i / cols) * (cell + 30);
  composites.push({ input: await sharp(`${OUT}/${t.short.toLowerCase()}.webp`).resize(120, 120).png().toBuffer(), left: x + 15, top: y + 8 });
  composites.push({
    input: Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${cell}" height="30"><rect x="20" y="6" width="34" height="18" rx="4" fill="${t.colors[0]}"/><rect x="58" y="6" width="34" height="18" rx="4" fill="${t.colors[1]}"/><text x="100" y="20" font-family="Arial" font-size="13" font-weight="bold" fill="#fff">${t.short}</text></svg>`,
    ),
    left: x,
    top: y + 132,
  });
}
const sheet = process.env.SHEET;
if (sheet) {
  await sharp({ create: { width: cols * cell, height: rows * (cell + 30), channels: 4, background: "#1c1926" } }).composite(composites).png().toFile(sheet);
  console.log("Planche de contrôle :", sheet);
}
console.log(`${done.length} logos prêts dans ${OUT}`);
