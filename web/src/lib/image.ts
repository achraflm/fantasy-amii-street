// Préparation des logos d'équipes importés par les organisateurs :
// redimensionnement (pour rester léger) et détection des deux couleurs dominantes pour le maillot.

import type { Team } from "./types";

const MAX_SIZE = 256;

export interface PreparedLogo {
  /** Image prête à afficher, encodée en data URL (à remplacer par une URL Supabase Storage). */
  dataUrl: string;
  /** Couleur principale et secondaire détectées, en hexadécimal. */
  colors: [string, string];
}

const hex = (r: number, g: number, b: number) => "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();

/** Deux couleurs les plus présentes, en privilégiant les teintes vives et en évitant deux couleurs trop proches. */
function dominantColors(pixels: Uint8ClampedArray): [string, string] {
  const buckets = new Map<number, { weight: number; r: number; g: number; b: number; n: number }>();
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 160) continue; // transparent
    const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const saturation = max === 0 ? 0 : (max - min) / max;
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
    const bucket = buckets.get(key) ?? { weight: 0, r: 0, g: 0, b: 0, n: 0 };
    bucket.weight += 0.25 + saturation; // une couleur vive compte plus qu'un gris
    bucket.r += r;
    bucket.g += g;
    bucket.b += b;
    bucket.n++;
    buckets.set(key, bucket);
  }
  const ranked = [...buckets.values()]
    .sort((a, b) => b.weight - a.weight)
    .map((c) => [Math.round(c.r / c.n), Math.round(c.g / c.n), Math.round(c.b / c.n)] as const);
  if (!ranked.length) return ["#E11D48", "#FFFFFF"];
  const first = ranked[0];
  const distance = (c: readonly number[]) => Math.abs(c[0] - first[0]) + Math.abs(c[1] - first[1]) + Math.abs(c[2] - first[2]);
  const second = ranked.find((c) => distance(c) > 150) ?? (first[0] + first[1] + first[2] > 380 ? [20, 20, 20] : [255, 255, 255]);
  return [hex(first[0], first[1], first[2]), hex(second[0], second[1], second[2])];
}

export async function prepareLogo(file: File): Promise<PreparedLogo> {
  if (!file.type.startsWith("image/")) throw new Error("Ce fichier n'est pas une image.");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("Image illisible. Utilise un PNG, un JPG ou un WebP.");
  });
  const scale = Math.min(1, MAX_SIZE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const colors = dominantColors(ctx.getImageData(0, 0, canvas.width, canvas.height).data);
  // WebP garde la transparence et pèse peu ; les navigateurs qui ne savent pas l'écrire renvoient du PNG.
  return { dataUrl: canvas.toDataURL("image/webp", 0.9), colors };
}

const normalize = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\.[a-z0-9]+$/, "")
    .replace(/[^a-z0-9]/g, "");

/**
 * Retrouve l'équipe visée par un nom de fichier : « MOG.png », « mogador-212.jpg », « FC Oxford.webp »…
 * Compare au sigle, puis au nom complet, puis au nom sans « FC ».
 */
export function matchTeamByFilename(filename: string, teams: Team[]): Team | undefined {
  const key = normalize(filename);
  if (!key) return undefined;
  return (
    teams.find((t) => normalize(t.short_name) === key) ??
    teams.find((t) => normalize(t.name) === key) ??
    teams.find((t) => normalize(t.name).replace(/^fc|fc$/g, "") === key.replace(/^fc|fc$/g, "")) ??
    (key.length >= 4 ? teams.find((t) => normalize(t.name).includes(key) || key.includes(normalize(t.name))) : undefined)
  );
}
