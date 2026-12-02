import type { EventType, Position } from "./types";

const time = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });
const day = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const month = new Intl.DateTimeFormat("fr-FR", { month: "short" });

export const fmtTime = (ts: number) => time.format(ts);
export const fmtDay = (ts: number) => {
  const text = day.format(ts);
  return text.charAt(0).toUpperCase() + text.slice(1);
};
export const fmtDayNumber = (ts: number) => String(new Date(ts).getDate()).padStart(2, "0");
export const fmtMonth = (ts: number) => month.format(ts).replace(".", "");

export const fmtPrice = (price: number) => `${price.toFixed(1).replace(".", ",")} M`;
/** Prix affiché dans les listes de recrutement : un prix à 0 M s'écrit « Gratuit ». */
export const fmtCost = (price: number) => (price > 0 ? fmtPrice(price) : "Gratuit");
/** « à l'instant », « il y a 12 min », « il y a 3 h », puis la date. */
export function fmtAgo(ts: number, now = Date.now()) {
  const minutes = Math.floor((now - ts) / 60_000);
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  if (minutes < 24 * 60) return `il y a ${Math.floor(minutes / 60)} h`;
  if (minutes < 48 * 60) return `hier à ${fmtTime(ts)}`;
  return `${fmtDay(ts)} à ${fmtTime(ts)}`;
}
export const fmtPoints = (points: number) => (points > 0 ? `+${points}` : String(points));

/** « Yassine El Amrani » → « Y. El Amrani » */
export function shortName(name: string) {
  const [first, ...rest] = name.split(" ");
  return rest.length ? `${first[0]}. ${rest.join(" ")}` : name;
}

export function fmtCountdown(ms: number) {
  if (ms <= 0) return "0 min";
  const minutes = Math.floor(ms / 60_000);
  const d = Math.floor(minutes / 1440);
  const h = Math.floor((minutes % 1440) / 60);
  const m = minutes % 60;
  if (d > 0) return `${d} j ${h} h`;
  if (h > 0) return `${h} h ${String(m).padStart(2, "0")}`;
  return `${m} min`;
}

export const POSITION_LABEL: Record<Position, string> = {
  GK: "Gardien",
  PLAYER: "Joueur",
  COACH: "Entraîneur",
};
export const POSITION_SHORT: Record<Position, string> = { GK: "Gardien", PLAYER: "Joueur", COACH: "Coach" };

export const EVENT_LABEL: Record<EventType, string> = {
  participation: "Titulaire",
  goal: "But",
  assist: "Passe décisive",
  clean_sheet: "Clean sheet",
  yellow_card: "Carton jaune",
  red_card: "Carton rouge",
  own_goal: "But contre son camp",
  coach_points: "Résultat entraîneur",
};

/**
 * Points entraîneur en fin de match :
 * - Défaite : 0 pt
 * - Match nul : 1 pt
 * - Victoire : 2 pts + 1 pt par palier de 2 buts d'écart (écart 2 -> 3 pts, 4 -> 4 pts, 6 -> 5 pts...)
 */
export function coachMatchPoints(goalsFor: number, goalsAgainst: number): number {
  if (goalsFor < goalsAgainst) return 0;
  if (goalsFor === goalsAgainst) return 1;
  return 2 + Math.floor((goalsFor - goalsAgainst) / 2);
}

/** Noir ou blanc selon la couleur de fond, pour rester lisible sur un maillot. */
export function inkOn(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#000000" : "#ffffff";
}
