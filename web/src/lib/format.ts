import type { EventType, Position, ScoringKey } from "./types";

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
  sub_appearance: "Entré en jeu",
  goal: "But",
  assist: "Passe décisive",
  clean_sheet: "Clean sheet",
  saves_3: "3 arrêts",
  penalty_save: "Penalty arrêté",
  defensive_contribution: "Contributions défensives",
  bonus_3: "Bonus 1er",
  bonus_2: "Bonus 2e",
  bonus_1: "Bonus 3e",
  penalty_miss: "Penalty raté",
  goals_conceded_2: "2 buts encaissés",
  yellow_card: "Carton jaune",
  red_card: "Carton rouge",
  own_goal: "But contre son camp",
  coach_points: "Résultat entraîneur",
};

/** Barème affiché (règles du jeu, administration), dans l'ordre de lecture, avec ce qui déclenche chaque ligne. */
export const SCORING_RULES: { key: ScoringKey; label: string; detail: string }[] = [
  { key: "participation", label: "Titulaire", detail: "Sur le terrain au coup d'envoi (au moins la moitié du match)" },
  { key: "sub_appearance", label: "Entré en jeu", detail: "Moins de la moitié du match" },
  { key: "goal_gk", label: "But d'un gardien", detail: "Par but marqué" },
  { key: "goal", label: "But d'un joueur", detail: "Par but marqué" },
  { key: "assist", label: "Passe décisive", detail: "Dernière passe ou touche avant le but, tir repoussé, penalty ou coup franc obtenu" },
  { key: "clean_sheet", label: "Clean sheet gardien", detail: "Aucun but encaissé, s'il a joué" },
  { key: "clean_sheet_player", label: "Clean sheet joueur", detail: "Aucun but encaissé, s'il a joué" },
  { key: "saves_3", label: "3 arrêts", detail: "Gardien, par tranche de 3 tirs arrêtés" },
  { key: "penalty_save", label: "Penalty arrêté", detail: "Par penalty arrêté" },
  { key: "defensive_contribution", label: "Contributions défensives", detail: "10 dégagements, contres, interceptions, tacles ou récupérations dans le match" },
  { key: "bonus_3", label: "Bonus meilleur joueur", detail: "Choisi par l'organisation à la fin du match" },
  { key: "bonus_2", label: "Bonus 2e meilleur joueur", detail: "Choisi par l'organisation à la fin du match" },
  { key: "bonus_1", label: "Bonus 3e meilleur joueur", detail: "Choisi par l'organisation à la fin du match" },
  { key: "penalty_miss", label: "Penalty raté", detail: "Par penalty manqué" },
  { key: "goals_conceded_2", label: "Buts encaissés", detail: "Gardien, par tranche de 2 buts encaissés" },
  { key: "yellow_card", label: "Carton jaune", detail: "Avertissement" },
  { key: "red_card", label: "Carton rouge", detail: "Expulsion" },
  { key: "own_goal", label: "But contre son camp", detail: "Par but contre son camp" },
];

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
