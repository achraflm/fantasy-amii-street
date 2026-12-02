// Types alignés sur le schéma Supabase (supabase/migrations/0001_init.sql).
// Les champs en snake_case correspondent aux colonnes, pour brancher l'API sans conversion.

export type Position = "GK" | "PLAYER" | "COACH";
export type MatchStatus = "scheduled" | "live" | "finished";
export type EventType =
  | "participation"
  | "goal"
  | "assist"
  | "yellow_card"
  | "red_card"
  | "clean_sheet"
  | "own_goal"
  | "coach_points";

export interface Team {
  id: string;
  name: string;
  short_name: string;
  logo_url: string | null;
  kit_primary_color: string;
  kit_secondary_color: string;
  /** Lettre de la poule, de A à H (colonne teams.group_name, sans le préfixe « Poule »). Vide tant que le tirage n'est pas fait. */
  group: string;
}

export interface Player {
  id: string;
  team_id: string;
  name: string;
  position: Position;
  price: number;
}

export interface Phase {
  id: string;
  name: string;
  /** Libellé court pour les onglets. */
  short: string;
  order_index: number;
  deadline_at: number;
}

export interface Match {
  id: string;
  phase_id: string;
  home_team_id: string;
  away_team_id: string;
  kickoff_at: number;
  status: MatchStatus;
}

export interface MatchEvent {
  id: string;
  match_id: string;
  player_id: string;
  event_type: EventType;
  points_awarded: number;
  created_at: number;
}

/** 5 titulaires (4 joueurs + 1 gardien) + 1 remplaçant + 1 entraîneur. `null` = place vide. */
export interface Squad {
  starters: (string | null)[];
  sub: string | null;
  coach?: string | null;
  /** ID du titulaire choisi capitaine (points doublés ×2). */
  captain?: string | null;
  transfers_made?: number;
  transfer_cost?: number;
}

export interface Manager {
  id: string;
  name: string;
  team_name: string;
  squad: Squad;
}

export interface User {
  id?: string;
  name: string;
  email: string;
  role: "student" | "admin";
}

/** Notification de la table notifications : annonce de journée, rappel de deadline, information. */
export interface Notice {
  id: string;
  kind: "round" | "reminder" | "info";
  title: string;
  body: string;
  /** Lien interne vers l'écran concerné. */
  url: string;
  phase_id: string | null;
  created_at: number;
}

export interface LeaderboardRow {
  id: string;
  name: string;
  team_name: string;
  total_points: number;
}
