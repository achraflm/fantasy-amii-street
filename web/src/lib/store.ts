"use client";

// Store réactif côté client :
// - Si NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_ANON_KEY sont définies,
//   toutes les lectures/écritures passent par Supabase (Auth, PostgreSQL, RPC, Storage, Realtime).
// - Sinon, l'application tourne sur les données de démonstration locales (src/lib/demo.ts).

import { useSyncExternalStore } from "react";
import { BUDGET, SCORING, buildDemo, rulePoints } from "./demo";
import { coachMatchPoints } from "./format";
import { showSystemNotice, subscribeToPush } from "./push";
import { HAS_SUPABASE, createClient } from "./supabase/client";
import type { EventType, LeaderboardRow, Manager, Match, MatchEvent, Notice, Phase, Player, Position, ScoringKey, Squad, Team, User } from "./types";
import type { PhaseImport } from "./schemas";

export interface Toast {
  id: number;
  text: string;
  tone: "ok" | "error";
}

export interface AppState {
  mode: "demo" | "supabase";
  loading: boolean;
  teams: Team[];
  players: Player[];
  phases: Phase[];
  matches: Match[];
  events: MatchEvent[];
  managers: Manager[];
  /** Classement général issu de la vue public_leaderboard (mode Supabase). */
  leaderboard: LeaderboardRow[];
  /** Points par phase et par utilisateur issus de fantasy_squads (mode Supabase). */
  phaseScores: Record<string, Record<string, number>>;
  /** Équipe fantasy du compte connecté, par phase. */
  squads: Record<string, Squad>;
  user: User | null;
  teamName: string;
  /** Barème en vigueur (table scoring_rules). */
  scoring: Record<ScoringKey, number>;
  /** Annonces de journée et rappels, du plus récent au plus ancien. */
  notices: Notice[];
  /** Date de la dernière ouverture de la cloche, sur cet appareil. */
  noticesSeenAt: number;
  toast: Toast | null;
}

const STORAGE_KEY = "fas:v7";
type TeamEdit = Pick<Team, "id" | "logo_url" | "kit_primary_color" | "kit_secondary_color">;
interface Saved extends Pick<AppState, "squads" | "user" | "teamName" | "players" | "scoring"> {
  teamEdits: TeamEdit[];
}
const DEMO_USER: User = { name: "Compte démo", email: "demo@arti-street.ma", role: "admin" };
const SEEN_KEY = "fas:notices-seen";
const ORDER_KEY = "fas:squad-order";

/** Ordre des 5 titulaires tel que placé par l'étudiant, par journée (cet appareil). */
function readSquadOrder(): Record<string, (string | null)[]> {
  try {
    return JSON.parse(localStorage.getItem(ORDER_KEY) ?? "{}");
  } catch {
    return {};
  }
}
function rememberSquadOrder(phaseId: string, starters: (string | null)[]) {
  try {
    localStorage.setItem(ORDER_KEY, JSON.stringify({ ...readSquadOrder(), [phaseId]: starters }));
  } catch {
    // stockage indisponible : l'ordre de la base (pick_order) reste utilisé
  }
}

/**
 * Remet les titulaires dans l'ordre choisi par l'étudiant quand c'est la même équipe :
 * d'abord l'équipe déjà affichée, sinon l'ordre mémorisé sur l'appareil. Sinon, l'ordre de la base.
 */
function keepChosenOrder(phaseId: string, fromDb: (string | null)[]): (string | null)[] {
  const sameSet = (a: (string | null)[]) =>
    a.length === fromDb.length && [...a].sort().join("|") === [...fromDb].sort().join("|");
  const shown = state?.squads[phaseId]?.starters;
  if (shown && sameSet(shown)) return shown;
  const remembered = readSquadOrder()[phaseId];
  if (remembered && sameSet(remembered)) return remembered;
  return fromDb;
}

function readSeenAt(): number {
  try {
    return Number(localStorage.getItem(SEEN_KEY)) || 0;
  } catch {
    return 0;
  }
}

let state: AppState | null = null;
const listeners = new Set<() => void>();
let baseTeams = new Map<string, Team>();
let supabaseInitialized = false;

function emit() {
  listeners.forEach((l) => l());
}

function initDemo(): AppState {
  const demo = buildDemo(Date.now());
  let saved: Partial<Saved> = {};
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
  } catch {
    // stockage indisponible ou corrompu : on repart de la démo
  }
  baseTeams = new Map(demo.teams.map((t) => [t.id, t]));
  const edits = new Map((saved.teamEdits ?? []).map((e) => [e.id, e]));
  return {
    mode: "demo",
    loading: false,
    teams: demo.teams.map((t) => ({ ...t, ...edits.get(t.id) })),
    players: saved.players ?? demo.players,
    phases: demo.phases,
    matches: demo.matches,
    events: demo.events,
    managers: demo.managers,
    leaderboard: [],
    phaseScores: {},
    squads: saved.squads ?? { p1: demo.defaultSquad, p2: demo.defaultSquad },
    user: saved.user === undefined ? DEMO_USER : saved.user,
    teamName: saved.teamName ?? "Les Mécanos",
    scoring: { ...SCORING, ...saved.scoring },
    notices: [...demo.notices].sort((a, b) => b.created_at - a.created_at),
    noticesSeenAt: readSeenAt(),
    toast: null,
  };
}

function initSupabaseShell(): AppState {
  return {
    mode: "supabase",
    loading: true,
    teams: [],
    players: [],
    phases: [],
    matches: [],
    events: [],
    managers: [],
    leaderboard: [],
    phaseScores: {},
    squads: {},
    user: null,
    teamName: "Mon équipe",
    scoring: { ...SCORING },
    notices: [],
    noticesSeenAt: readSeenAt(),
    toast: null,
  };
}

/** Met à jour l'état. En mode démo, persiste aussi dans localStorage. */
function set(patch: Partial<AppState>): boolean {
  if (!state) return false;
  state = { ...state, ...patch };
  let stored = true;
  if (state.mode === "demo") {
    try {
      const { squads, user, teamName, players, scoring } = state;
      const teamEdits = state.teams
        .filter((t) => {
          const base = baseTeams.get(t.id);
          return (
            !base ||
            base.logo_url !== t.logo_url ||
            base.kit_primary_color !== t.kit_primary_color ||
            base.kit_secondary_color !== t.kit_secondary_color
          );
        })
        .map(({ id, logo_url, kit_primary_color, kit_secondary_color }) => ({ id, logo_url, kit_primary_color, kit_secondary_color }));
      const saved: Saved = { squads, user, teamName, players, scoring, teamEdits };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {
      stored = false;
    }
  }
  emit();
  return stored;
}

// ---------------------------------------------------------------- Chargement Supabase

async function loadUserAndSquads() {
  if (!HAS_SUPABASE) return;
  const supabase = createClient();
  const { data: authData } = await supabase.auth.getUser();
  const authUser = authData.user;
  if (!authUser) {
    set({ user: null, squads: {}, teamName: "Mon équipe" });
    return;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, team_name")
    .eq("id", authUser.id)
    .maybeSingle();

  const user: User = {
    id: authUser.id,
    name: profile?.full_name || authUser.user_metadata?.full_name || authUser.email?.split("@")[0] || "Participant",
    email: profile?.email || authUser.email || "",
    role: profile?.role === "admin" ? "admin" : "student",
  };

  type SquadRow = {
    id: string;
    phase_id: string;
    transfers_made?: number | null;
    transfer_cost?: number | null;
    fantasy_squad_players: { player_id: string; is_starter: boolean; is_captain?: boolean; pick_order?: number }[] | null;
  };
  let squadRows: SquadRow[] | null = null;

  // pick_order (0012) donne l'ordre d'enregistrement ; sans lui, la base renvoie les joueurs dans un ordre arbitraire.
  const orderedRes = await supabase
    .from("fantasy_squads")
    .select("id, phase_id, transfers_made, transfer_cost, fantasy_squad_players(player_id, is_starter, is_captain, pick_order)")
    .eq("user_id", authUser.id);
  const fullRes = orderedRes.error
    ? await supabase
        .from("fantasy_squads")
        .select("id, phase_id, transfers_made, transfer_cost, fantasy_squad_players(player_id, is_starter, is_captain)")
        .eq("user_id", authUser.id)
    : orderedRes;

  if (!fullRes.error) {
    squadRows = (fullRes.data ?? []) as unknown as SquadRow[];
  } else {
    // Repli si les migrations 0005/0008 n'ont pas encore été exécutées sur Supabase
    const fallbackRes = await supabase
      .from("fantasy_squads")
      .select("id, phase_id, fantasy_squad_players(player_id, is_starter)")
      .eq("user_id", authUser.id);
    if (!fallbackRes.error) squadRows = (fallbackRes.data ?? []) as unknown as SquadRow[];
  }

  const playerById = new Map((state?.players ?? []).map((p) => [p.id, p]));
  const squads: Record<string, Squad> = squadRows ? {} : { ...(state?.squads ?? {}) };
  for (const row of squadRows ?? []) {
    const picks = [...(row.fantasy_squad_players ?? [])].sort((a, b) => (a.pick_order ?? 0) - (b.pick_order ?? 0));
    const starterIds = picks.filter((p) => p.is_starter).map((p) => p.player_id);
    const coachId = starterIds.find((id) => playerById.get(id)?.position === "COACH") ?? null;
    const onPitch = starterIds.filter((id) => id !== coachId);
    const gkId = onPitch.find((id) => playerById.get(id)?.position === "GK") ?? null;
    const fieldIds = onPitch.filter((id) => id !== gkId);
    const starters = keepChosenOrder(row.phase_id, [
      fieldIds[0] ?? null,
      fieldIds[1] ?? null,
      fieldIds[2] ?? null,
      fieldIds[3] ?? null,
      gkId ?? fieldIds[4] ?? null,
    ]);
    const sub = picks.find((p) => !p.is_starter)?.player_id ?? null;
    const captain = picks.find((p) => p.is_starter && p.is_captain && onPitch.includes(p.player_id))?.player_id ?? starters[0] ?? null;
    squads[row.phase_id] = {
      starters,
      sub,
      coach: coachId,
      captain,
      transfers_made: row.transfers_made ?? 0,
      transfer_cost: row.transfer_cost ?? 0,
    };
  }

  set({
    user,
    teamName: profile?.team_name || `Équipe ${user.name}`,
    squads,
  });
}

async function loadLeaderboard() {
  if (!HAS_SUPABASE) return;
  const supabase = createClient();
  const [lbRes, sqRes] = await Promise.all([
    supabase.from("public_leaderboard").select("id, full_name, team_name, total_points").order("total_points", { ascending: false }),
    supabase.from("fantasy_squads").select("user_id, phase_id, phase_points"),
  ]);

  const leaderboard: LeaderboardRow[] = (lbRes.data ?? []).map((r) => ({
    id: r.id,
    name: r.full_name,
    team_name: r.team_name,
    total_points: r.total_points ?? 0,
  }));

  const phaseScores: Record<string, Record<string, number>> = {};
  for (const s of sqRes.data ?? []) {
    if (!phaseScores[s.phase_id]) phaseScores[s.phase_id] = {};
    phaseScores[s.phase_id][s.user_id] = s.phase_points ?? 0;
  }

  set({ leaderboard, phaseScores });
}

const NOTICE_COLUMNS = "id, kind, title, body, url, phase_id, created_at";

type NoticeRow = { id: string; kind: string; title: string; body: string; url: string; phase_id: string | null; created_at: string };
function toNotice(r: NoticeRow): Notice {
  return {
    id: r.id,
    kind: r.kind === "round" || r.kind === "reminder" ? r.kind : "info",
    title: r.title,
    body: r.body,
    url: r.url.startsWith("/") && !r.url.startsWith("//") ? r.url : "/",
    phase_id: r.phase_id,
    created_at: Date.parse(r.created_at),
  };
}

/** Nouvelle annonce : en tête de la cloche, bandeau dans l'app, et notification système si l'app est en arrière-plan. */
function receiveNotice(notice: Notice) {
  if (!state || state.notices.some((n) => n.id === notice.id)) return;
  set({ notices: [notice, ...state.notices] });
  toast(notice.title);
  void showSystemNotice(notice);
}

/** La base stocke « Poule A » ; l'interface ne garde que la lettre (vide si la poule n'est pas encore tirée). */
function groupLetter(groupName: string | null | undefined): string {
  return (groupName ?? "").replace(/^(poule|groupe)\s+/i, "").trim();
}

let loadErrorShown = false;

export async function refreshSupabaseData() {
  if (!HAS_SUPABASE) return;
  const supabase = createClient();

  const [teamsRes, playersRes, phasesRes, matchesRes, eventsRes, rulesRes, noticesRes] = await Promise.all([
    supabase.from("teams").select("id, name, short_name, logo_url, kit_primary_color, kit_secondary_color, group_name").order("name"),
    supabase.from("players").select("id, team_id, name, position, price").order("name"),
    supabase.from("phases").select("id, name, short_label, order_index, deadline_at").order("order_index"),
    supabase.from("matches").select("id, phase_id, home_team_id, away_team_id, kickoff_at, status").order("kickoff_at"),
    supabase.from("match_events").select("id, match_id, player_id, event_type, points_awarded, created_at").order("created_at"),
    supabase.from("scoring_rules").select("event_type, points"),
    supabase.from("notifications").select(NOTICE_COLUMNS).order("created_at", { ascending: false }).limit(30),
  ]);

  // Base injoignable ou migrations non appliquées : on le dit une fois, plutôt qu'un écran vide sans explication.
  const failed = [teamsRes, playersRes, phasesRes, matchesRes, eventsRes, rulesRes].find((r) => r.error);
  if (failed && !loadErrorShown) {
    loadErrorShown = true;
    queueMicrotask(() => toast("Impossible de charger les données du tournoi. Réessaie dans un instant.", "error"));
  }

  const scoring: Record<ScoringKey, number> = { ...SCORING };
  for (const r of rulesRes.data ?? []) {
    if (r.event_type in scoring) scoring[r.event_type as ScoringKey] = r.points;
  }

  const teams: Team[] = (teamsRes.data ?? []).map((t) => ({
    id: t.id,
    name: t.name,
    short_name: t.short_name,
    logo_url: t.logo_url,
    kit_primary_color: t.kit_primary_color,
    kit_secondary_color: t.kit_secondary_color,
    group: groupLetter(t.group_name),
  }));

  const players: Player[] = (playersRes.data ?? []).map((p) => ({
    id: p.id,
    team_id: p.team_id,
    name: p.name,
    position: p.position === "GK" ? "GK" : p.position === "COACH" ? "COACH" : "PLAYER",
    price: Number(p.price),
  }));

  const phases: Phase[] = (phasesRes.data ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    short: p.short_label || p.name,
    order_index: p.order_index,
    deadline_at: Date.parse(p.deadline_at),
  }));

  const matches: Match[] = (matchesRes.data ?? []).map((m) => ({
    id: m.id,
    phase_id: m.phase_id,
    home_team_id: m.home_team_id,
    away_team_id: m.away_team_id,
    kickoff_at: Date.parse(m.kickoff_at),
    status: m.status as Match["status"],
  }));

  const events: MatchEvent[] = (eventsRes.data ?? []).map((e) => ({
    id: e.id,
    match_id: e.match_id,
    player_id: e.player_id,
    event_type: e.event_type as EventType,
    points_awarded: e.points_awarded,
    created_at: Date.parse(e.created_at),
  }));

  // Table absente (migration 0008 pas encore appliquée) : on garde simplement une cloche vide.
  const notices = (noticesRes.data ?? []).map(toNotice);

  set({ teams, players, phases, matches, events, scoring, notices, loading: false });
  await Promise.all([loadUserAndSquads(), loadLeaderboard()]);
}

function startSupabaseSync() {
  if (!HAS_SUPABASE || supabaseInitialized) return;
  supabaseInitialized = true;
  const supabase = createClient();

  void refreshSupabaseData();

  supabase.auth.onAuthStateChange((event) => {
    void loadUserAndSquads();
    void loadLeaderboard();
    if (event === "SIGNED_IN") void subscribeToPush();
  });

  // Synchronisation en direct des matchs et des événements (cahier des charges §2.2 / §2.3)
  supabase
    .channel("tournament-live")
    .on("postgres_changes", { event: "*", schema: "public", table: "matches" }, () => {
      void refreshSupabaseData();
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "match_events" }, () => {
      void refreshSupabaseData();
    })
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications" }, (payload) => {
      const notice = toNotice(payload.new as NoticeRow);
      receiveNotice(notice);
      // Une annonce de journée crée aussi la journée, ses matchs et les équipes reportées.
      if (notice.kind === "round") void refreshSupabaseData();
    })
    .subscribe();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!state) {
    state = HAS_SUPABASE ? initSupabaseShell() : initDemo();
    if (HAS_SUPABASE) startSupabaseSync();
    queueMicrotask(emit);
  }
  return () => {
    listeners.delete(listener);
  };
}

/** `null` tant que l'app n'est pas montée côté client. */
export function useAppState(): AppState | null {
  return useSyncExternalStore(subscribe, () => state, () => null);
}

/** À utiliser dans les écrans, rendus uniquement une fois le store prêt (voir AppShell). */
export function useStore(): AppState {
  const s = useAppState();
  if (!s) throw new Error("Store utilisé avant l'initialisation");
  return s;
}

// ---------------------------------------------------------------- Actions

let toastId = 0;
export function toast(text: string, tone: Toast["tone"] = "ok") {
  const id = ++toastId;
  set({ toast: { id, text, tone } });
  setTimeout(() => {
    if (state?.toast?.id === id) set({ toast: null });
  }, 2600);
}

export function signIn(user: User) {
  set({ user });
  if (HAS_SUPABASE) {
    void loadUserAndSquads();
    void loadLeaderboard();
  }
}

export function signOut() {
  if (HAS_SUPABASE) {
    void createClient().auth.signOut();
  }
  set({ user: null, squads: {} });
}

export function setTeamName(teamName: string) {
  set({ teamName });
  if (HAS_SUPABASE && state?.user?.id) {
    const uid = state.user.id;
    void createClient()
      .from("profiles")
      .update({ team_name: teamName })
      .eq("id", uid)
      .then(({ error }) => {
        if (error) toast("Impossible d'enregistrer le nom d'équipe.", "error");
        else void loadLeaderboard();
      });
  }
}

export async function saveSquad(phaseId: string, squad: Squad): Promise<{ ok: boolean; error?: string }> {
  if (!state) return { ok: false, error: "Store non initialisé." };
  const previous = state.squads;
  const prevPhaseSquad = previousSquad(state, phaseId);
  const free = freeTransfersForPhase(state, phaseId);
  const transfers_made = countTransfers(prevPhaseSquad, squad);
  const transfer_cost = free === null ? 0 : transferPenalty(transfers_made, free);
  const captain = squad.captain && squad.starters.includes(squad.captain) ? squad.captain : (squad.starters.find(Boolean) ?? null);
  const enriched: Squad = { ...squad, captain, transfers_made, transfer_cost };

  if (!HAS_SUPABASE) {
    set({ squads: { ...state.squads, [phaseId]: enriched } });
    return { ok: true };
  }

  const playersPayload = [
    ...squad.starters
      .filter((id): id is string => Boolean(id))
      .map((player_id) => ({ player_id, is_starter: true, is_captain: player_id === captain })),
    ...(squad.coach ? [{ player_id: squad.coach, is_starter: true, is_captain: false }] : []),
    ...(squad.sub ? [{ player_id: squad.sub, is_starter: false, is_captain: false }] : []),
  ];

  const rpcPhaseId = phaseId === "preseason" ? null : phaseId;
  const { error } = await createClient().rpc("save_fantasy_squad", {
    p_phase_id: rpcPhaseId,
    p_players: playersPayload,
  });

  if (error) {
    set({ squads: previous });
    return { ok: false, error: error.message || "Enregistrement refusé par le serveur." };
  }

  rememberSquadOrder(phaseId, squad.starters);
  set({ squads: { ...state.squads, [phaseId]: enriched } });
  if (rpcPhaseId === null) {
    await refreshSupabaseData();
  } else {
    await Promise.all([loadUserAndSquads(), loadLeaderboard()]);
  }
  return { ok: true };
}

let eventId = 100_000;
function makeEvent(match_id: string, player_id: string, event_type: EventType, pointsOverride?: number): MatchEvent {
  const position = state?.players.find((p) => p.id === player_id)?.position ?? "PLAYER";
  const points = pointsOverride ?? rulePoints(state?.scoring ?? SCORING, event_type, position);
  return { id: `e-${++eventId}`, match_id, player_id, event_type, points_awarded: points, created_at: Date.now() };
}

export function addEvent(matchId: string, playerId: string, type: EventType) {
  if (!state) return;
  if (!HAS_SUPABASE) {
    set({ events: [...state.events, makeEvent(matchId, playerId, type)] });
    return;
  }

  void createClient()
    .from("match_events")
    .insert({ match_id: matchId, player_id: playerId, event_type: type })
    .select("id, match_id, player_id, event_type, points_awarded, created_at")
    .single()
    .then(({ data, error }) => {
      if (error || !data || !state) {
        toast(error?.message || "Impossible d'enregistrer l'action.", "error");
        return;
      }
      const ev: MatchEvent = {
        id: data.id,
        match_id: data.match_id,
        player_id: data.player_id,
        event_type: data.event_type as EventType,
        points_awarded: data.points_awarded,
        created_at: Date.parse(data.created_at),
      };
      if (!state.events.some((e) => e.id === ev.id)) {
        set({ events: [...state.events, ev] });
      }
      void loadLeaderboard();
    });
}

export function removeEvent(id: string) {
  if (!state) return;
  const previous = state.events;
  set({ events: state.events.filter((e) => e.id !== id) });

  if (!HAS_SUPABASE) return;
  void createClient()
    .from("match_events")
    .delete()
    .eq("id", id)
    .then(({ error }) => {
      if (error) {
        set({ events: previous });
        toast(error.message || "Impossible d'annuler l'action.", "error");
      } else {
        void loadLeaderboard();
      }
    });
}

/** Coup d'envoi : le match passe en direct et les titulaires reçoivent leurs points de participation. */
export function startMatch(matchId: string, starterIds: string[]) {
  if (!state) return;
  if (!HAS_SUPABASE) {
    set({
      matches: state.matches.map((m) => (m.id === matchId ? { ...m, status: "live", kickoff_at: Date.now() } : m)),
      events: [...state.events, ...starterIds.map((id) => makeEvent(matchId, id, "participation"))],
    });
    return;
  }

  void createClient()
    .rpc("start_match", { p_match_id: matchId, p_starter_ids: starterIds })
    .then(({ error }) => {
      if (error) toast(error.message || "Impossible de lancer le match.", "error");
      else void refreshSupabaseData();
    });
}

/** Clôture : clean sheet pour les gardiens et défenseurs d'une équipe qui n'a pas encaissé. */
export function finishMatch(matchId: string) {
  if (!state) return;
  if (!HAS_SUPABASE) {
    const match = state.matches.find((m) => m.id === matchId);
    if (!match || match.status === "finished") return;
    const score = getIndex(state).scores.get(matchId) ?? { home: 0, away: 0 };
    const bonus: MatchEvent[] = [];
    // Comme finish_match (0013) : seuls ceux qui ont joué (titulaires ou entrés en jeu) reçoivent clean sheet et malus.
    const played = new Set(
      state.events.filter((e) => e.match_id === matchId && (e.event_type === "participation" || e.event_type === "sub_appearance")).map((e) => e.player_id),
    );
    const closeSide = (teamId: string, conceded: number) => {
      const onPitch = state!.players.filter((p) => p.team_id === teamId && p.position !== "COACH" && played.has(p.id));
      if (conceded === 0) onPitch.forEach((p) => bonus.push(makeEvent(matchId, p.id, "clean_sheet")));
      for (let i = 0; i < Math.floor(conceded / 2); i++)
        onPitch.filter((p) => p.position === "GK").forEach((p) => bonus.push(makeEvent(matchId, p.id, "goals_conceded_2")));
    };
    closeSide(match.home_team_id, score.away);
    closeSide(match.away_team_id, score.home);

    const awardCoach = (teamId: string, goalsFor: number, goalsAgainst: number) => {
      const pts = coachMatchPoints(goalsFor, goalsAgainst);
      if (pts <= 0) return;
      state!.players
        .filter((p) => p.team_id === teamId && p.position === "COACH")
        .forEach((c) => bonus.push(makeEvent(matchId, c.id, "coach_points", pts)));
    };
    awardCoach(match.home_team_id, score.home, score.away);
    awardCoach(match.away_team_id, score.away, score.home);
    set({
      matches: state.matches.map((m) => (m.id === matchId ? { ...m, status: "finished" } : m)),
      events: [...state.events, ...bonus],
    });
    return;
  }

  void createClient()
    .rpc("finish_match", { p_match_id: matchId })
    .then(({ error }) => {
      if (error) toast(error.message || "Impossible de clôturer le match.", "error");
      else void refreshSupabaseData();
    });
}

/** La cloche a été ouverte : tout ce qui est arrivé jusqu'ici est lu. */
export function markNoticesSeen() {
  const now = Date.now();
  try {
    localStorage.setItem(SEEN_KEY, String(now));
  } catch {
    // stockage indisponible : le badge reviendra au prochain chargement
  }
  set({ noticesSeenAt: now });
}

export function unreadNotices(s: AppState) {
  return s.notices.filter((n) => n.created_at > s.noticesSeenAt).length;
}

/** Une journée est « annoncée » dès que son calendrier est publié. Avant, l'équipe est modifiable sans deadline réelle. */
export function isAnnounced(s: AppState, phaseId: string) {
  return s.matches.some((m) => m.phase_id === phaseId);
}

let noticeId = 0;
function localNotice(notice: Omit<Notice, "id" | "created_at">) {
  receiveNotice({ ...notice, id: `n-local-${++noticeId}`, created_at: Date.now() });
}

/** Rappel de deadline envoyé à tous les participants (admin). */
export async function notifyPhase(phaseId: string): Promise<{ ok: boolean; error?: string; push?: number }> {
  if (!state) return { ok: false, error: "Store non initialisé." };
  const phase = state.phases.find((p) => p.id === phaseId);
  if (!phase) return { ok: false, error: "Journée introuvable." };

  if (!HAS_SUPABASE) {
    const time = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(phase.deadline_at);
    localNotice({ kind: "reminder", title: `${phase.name} : dernière ligne droite`, body: `Les équipes se verrouillent le ${time}. Vérifie la tienne.`, url: "/equipe", phase_id: phase.id });
    return { ok: true };
  }

  const res = await fetch("/api/admin/notify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ phase_id: phaseId }),
  });
  const body = (await res.json().catch(() => ({}))) as { error?: string; push_sent?: number };
  if (!res.ok) return { ok: false, error: body.error || "Rappel refusé par le serveur." };
  return { ok: true, push: body.push_sent };
}

/** Import d'une phase validée. En mode Supabase, passe par /api/admin/import-phase (validation Zod serveur). */
export async function importPhase(data: PhaseImport): Promise<{ ok: boolean; error?: string; warnings?: string[]; carried?: number }> {
  if (!state) return { ok: false, error: "Store non initialisé." };

  if (HAS_SUPABASE) {
    const res = await fetch("/api/admin/import-phase", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string; missing?: string[]; warnings?: string[]; carried?: number };
    if (!res.ok) {
      return {
        ok: false,
        error: body.missing?.length ? `Sigles inconnus : ${body.missing.join(", ")}` : body.error || "Import refusé par le serveur.",
      };
    }
    await refreshSupabaseData();
    return { ok: true, warnings: body.warnings, carried: body.carried };
  }

  const byShort = new Map(state.teams.map((t) => [t.short_name.toUpperCase(), t]));
  const missing = new Set<string>();
  for (const m of data.matches)
    for (const short of [m.home_team_short, m.away_team_short]) if (!byShort.has(short.toUpperCase())) missing.add(short);
  if (missing.size) return { ok: false, error: `Sigles inconnus : ${[...missing].join(", ")}` };

  // Comme la route serveur : une journée de même ordre (ouverte avant l'annonce) est mise à jour, pas dupliquée.
  const existing = state.phases.find((p) => p.order_index === data.order_index);
  const id = existing?.id ?? `imp-${Date.now()}`;
  const phase: Phase = {
    id,
    name: data.phase_name,
    short: existing?.short ?? data.phase_name,
    order_index: data.order_index,
    deadline_at: Date.parse(data.deadline_at),
  };
  const otherPhases = state.phases.filter((p) => p.id !== id);
  const matches: Match[] = data.matches.map((m, i) => ({
    id: `${id}-${Date.now()}-${i + 1}`,
    phase_id: id,
    home_team_id: byShort.get(m.home_team_short.toUpperCase())!.id,
    away_team_id: byShort.get(m.away_team_short.toUpperCase())!.id,
    kickoff_at: Date.parse(m.kickoff_at),
    status: "scheduled",
  }));
  // Comme en base (carry_over_squads) : l'équipe la plus récente est reprise sur la nouvelle journée.
  const carry = state.squads[phase.id] ? undefined : previousSquad({ ...state, phases: [...otherPhases, phase] }, phase.id);
  set({
    phases: [...otherPhases, phase].sort((a, b) => a.order_index - b.order_index),
    matches: [...state.matches, ...matches],
    squads: carry ? { ...state.squads, [phase.id]: { ...carry, transfers_made: 0, transfer_cost: 0 } } : state.squads,
  });
  const deadline = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(phase.deadline_at);
  localNotice({
    kind: "round",
    title: `${phase.name} annoncée`,
    body: `${matches.length} ${matches.length > 1 ? "matchs" : "match"} au programme. Tu peux modifier ton équipe jusqu'au ${deadline}.`,
    url: "/equipe",
    phase_id: phase.id,
  });
  return { ok: true, carried: carry ? 1 : 0 };
}

// ---------------------------------------------------------------- Administration

async function uploadLogoIfDataUrl(team: Team, logoUrl: string | null | undefined): Promise<string | null | undefined> {
  if (!HAS_SUPABASE || !logoUrl || !logoUrl.startsWith("data:")) return logoUrl;
  const res = await fetch(logoUrl);
  const blob = await res.blob();
  const ext = blob.type.includes("webp") ? "webp" : "png";
  const path = `${team.short_name.toLowerCase()}.${ext}`;
  const supabase = createClient();
  const { error } = await supabase.storage.from("team-logos").upload(path, blob, { upsert: true, contentType: blob.type });
  if (error) throw error;
  const { data } = supabase.storage.from("team-logos").getPublicUrl(path);
  return `${data.publicUrl}?v=${Date.now()}`;
}

/** Logo et couleurs de maillot d'une équipe. */
export function updateTeam(teamId: string, patch: Partial<Pick<Team, "logo_url" | "kit_primary_color" | "kit_secondary_color">>) {
  if (!state) return false;
  const stored = set({ teams: state.teams.map((t) => (t.id === teamId ? { ...t, ...patch } : t)) });
  if (!HAS_SUPABASE) return stored;

  const team = state.teams.find((t) => t.id === teamId);
  if (!team) return false;

  void (async () => {
    try {
      const uploadedUrl = await uploadLogoIfDataUrl(team, patch.logo_url);
      const dbPatch = { ...patch, ...(uploadedUrl !== undefined ? { logo_url: uploadedUrl } : {}) };
      const { error } = await createClient().from("teams").update(dbPatch).eq("id", teamId);
      if (error) toast(error.message || "Erreur lors de la sauvegarde de l'équipe.", "error");
      else if (uploadedUrl && uploadedUrl !== patch.logo_url && state) {
        set({ teams: state.teams.map((t) => (t.id === teamId ? { ...t, logo_url: uploadedUrl } : t)) });
      }
    } catch {
      toast("Impossible d'envoyer le logo sur Supabase Storage.", "error");
    }
  })();
  return true;
}

/** Plusieurs équipes d'un coup (import groupé de logos). */
export function updateTeams(patches: Map<string, Partial<Team>>) {
  if (!state) return false;
  const stored = set({ teams: state.teams.map((t) => (patches.has(t.id) ? { ...t, ...patches.get(t.id) } : t)) });
  if (!HAS_SUPABASE) return stored;

  for (const [id, patch] of patches.entries()) {
    updateTeam(id, {
      logo_url: patch.logo_url,
      kit_primary_color: patch.kit_primary_color,
      kit_secondary_color: patch.kit_secondary_color,
    });
  }
  return true;
}

export const MAX_TEAM_PLAYERS = 6;
export const MAX_TEAM_COACHES = 1;

function validateRosterChange(
  players: Player[],
  teamId: string,
  name: string,
  position: Position,
  excludeId?: string,
): string | null {
  const normalized = name.trim().toLowerCase();
  if (!normalized) return "Le nom est obligatoire.";
  const teamRoster = players.filter((p) => p.team_id === teamId && p.id !== excludeId);
  if (teamRoster.some((p) => p.name.trim().toLowerCase() === normalized && p.position === position)) {
    return "Ce joueur existe déjà dans cette équipe à ce poste.";
  }
  if (position === "COACH") {
    const coaches = teamRoster.filter((p) => p.position === "COACH").length;
    if (coaches >= MAX_TEAM_COACHES) return `Limite atteinte : ${MAX_TEAM_COACHES} coach maximum par équipe.`;
  } else {
    const fieldPlayers = teamRoster.filter((p) => p.position !== "COACH").length;
    if (fieldPlayers >= MAX_TEAM_PLAYERS) return `Limite atteinte : ${MAX_TEAM_PLAYERS} joueurs maximum par équipe.`;
  }
  return null;
}

export async function updatePlayer(
  playerId: string,
  patch: Pick<Player, "name" | "position" | "price">,
): Promise<{ ok: boolean; error?: string }> {
  if (!state) return { ok: false, error: "Store non initialisé." };
  const current = state.players.find((p) => p.id === playerId);
  if (!current) return { ok: false, error: "Joueur introuvable." };

  const validationError = validateRosterChange(state.players, current.team_id, patch.name, patch.position, playerId);
  if (validationError) return { ok: false, error: validationError };

  const previous = state.players;
  set({ players: state.players.map((p) => (p.id === playerId ? { ...p, ...patch } : p)) });
  if (!HAS_SUPABASE) return { ok: true };

  const { error } = await createClient().from("players").update(patch).eq("id", playerId);
  if (error) {
    set({ players: previous });
    return { ok: false, error: error.message || "Impossible de modifier le joueur." };
  }
  return { ok: true };
}

export async function addPlayer(
  teamId: string,
  name: string,
  position: Position,
  price: number,
): Promise<{ ok: boolean; error?: string }> {
  if (!state) return { ok: false, error: "Store non initialisé." };

  const validationError = validateRosterChange(state.players, teamId, name, position);
  if (validationError) return { ok: false, error: validationError };

  if (!HAS_SUPABASE) {
    set({ players: [...state.players, { id: `p-new-${Date.now()}`, team_id: teamId, name: name.trim(), position, price }] });
    return { ok: true };
  }

  const { data, error } = await createClient()
    .from("players")
    .insert({ team_id: teamId, name: name.trim(), position, price })
    .select("id, team_id, name, position, price")
    .single();
  if (error || !data || !state) {
    return { ok: false, error: error?.message || "Impossible d'ajouter le joueur." };
  }
  set({
    players: [
      ...state.players,
      {
        id: data.id,
        team_id: data.team_id,
        name: data.name,
        position: data.position === "GK" ? "GK" : data.position === "COACH" ? "COACH" : "PLAYER",
        price: Number(data.price),
      },
    ],
  });
  return { ok: true };
}

export async function deletePlayer(playerId: string): Promise<{ ok: boolean; error?: string }> {
  if (!state) return { ok: false, error: "Store non initialisé." };
  const previous = state.players;

  if (!HAS_SUPABASE) {
    set({ players: state.players.filter((p) => p.id !== playerId) });
    return { ok: true };
  }

  const { error } = await createClient().from("players").delete().eq("id", playerId);
  if (error) {
    set({ players: previous });
    const msg = error.message.toLowerCase();
    if (msg.includes("foreign key") || msg.includes("violates")) {
      return { ok: false, error: "Impossible de supprimer : ce joueur est déjà présent dans un match ou une équipe fantasy." };
    }
    return { ok: false, error: error.message || "Impossible de supprimer le joueur." };
  }
  set({ players: state.players.filter((p) => p.id !== playerId) });
  return { ok: true };
}

/** Modifie le barème. Les actions déjà saisies gardent les points attribués au moment de la saisie. */
export function setScoring(type: ScoringKey, points: number) {
  if (!state) return;
  set({ scoring: { ...state.scoring, [type]: points } });
  if (!HAS_SUPABASE) return;
  void createClient()
    .from("scoring_rules")
    .upsert({ event_type: type, points })
    .then(({ error }) => {
      if (error) toast(error.message || "Impossible de modifier le barème.", "error");
    });
}

export function resetScoring() {
  set({ scoring: { ...SCORING } });
  if (!HAS_SUPABASE) return;
  const rows = (Object.entries(SCORING) as [ScoringKey, number][]).filter(([key]) => key !== "coach_points").map(([event_type, points]) => ({ event_type, points }));
  void createClient()
    .from("scoring_rules")
    .upsert(rows)
    .then(({ error }) => {
      if (error) toast(error.message || "Impossible de rétablir le barème.", "error");
    });
}

/** Efface toutes les données locales et recharge la démo d'origine. */
export function resetDemo() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // rien à effacer
  }
  window.location.reload();
}

// ---------------------------------------------------------------- Lecture

interface Index {
  team: Map<string, Team>;
  player: Map<string, Player>;
  match: Map<string, Match>;
  total: Map<string, number>;
  byPhase: Map<string, number>;
  scores: Map<string, { home: number; away: number }>;
  eventsByMatch: Map<string, MatchEvent[]>;
}

let cache: { events: MatchEvent[]; matches: Match[]; teams: Team[]; players: Player[]; index: Index } | null = null;

/** Tout ce qui se déduit des événements : scores et points. Recalculé seulement quand ils changent. */
export function getIndex(s: AppState): Index {
  if (cache && cache.events === s.events && cache.matches === s.matches && cache.teams === s.teams && cache.players === s.players)
    return cache.index;
  const index: Index = {
    team: new Map(s.teams.map((t) => [t.id, t])),
    player: new Map(s.players.map((p) => [p.id, p])),
    match: new Map(s.matches.map((m) => [m.id, m])),
    total: new Map(),
    byPhase: new Map(),
    scores: new Map(),
    eventsByMatch: new Map(),
  };
  for (const e of s.events) {
    const match = index.match.get(e.match_id);
    const player = index.player.get(e.player_id);
    if (!match || !player) continue;
    index.total.set(player.id, (index.total.get(player.id) ?? 0) + e.points_awarded);
    const key = `${match.phase_id}:${player.id}`;
    index.byPhase.set(key, (index.byPhase.get(key) ?? 0) + e.points_awarded);
    const list = index.eventsByMatch.get(match.id);
    if (list) list.push(e);
    else index.eventsByMatch.set(match.id, [e]);
    if (e.event_type === "goal" || e.event_type === "own_goal") {
      const score = index.scores.get(match.id) ?? { home: 0, away: 0 };
      const isHome = player.team_id === match.home_team_id;
      if ((e.event_type === "goal") === isHome) score.home++;
      else score.away++;
      index.scores.set(match.id, score);
    }
  }
  cache = { events: s.events, matches: s.matches, teams: s.teams, players: s.players, index };
  return index;
}

export function playerPoints(s: AppState, playerId: string, phaseId?: string) {
  const index = getIndex(s);
  return (phaseId ? index.byPhase.get(`${phaseId}:${playerId}`) : index.total.get(playerId)) ?? 0;
}

/** Équipe enregistrée sur la phase immédiatement précédente (pour calculer les transferts). */
export function previousSquad(s: AppState, phaseId: string): Squad | undefined {
  const phase = s.phases.find((p) => p.id === phaseId);
  if (!phase) return undefined;
  const prevPhases = s.phases.filter((p) => p.order_index < phase.order_index).sort((a, b) => b.order_index - a.order_index);
  for (const p of prevPhases) {
    if (s.squads[p.id]) return s.squads[p.id];
  }
  return undefined;
}

/** Nombre de transferts par rapport à la journée précédente (0 lors de la création initiale). */
export function countTransfers(prev: Squad | undefined, next: Squad): number {
  if (!prev) return 0;
  const prevSet = new Set([...prev.starters, prev.sub, prev.coach ?? null].filter((id): id is string => Boolean(id)));
  const nextIds = [...next.starters, next.sub, next.coach ?? null].filter((id): id is string => Boolean(id));
  return nextIds.filter((id) => !prevSet.has(id)).length;
}

/** Nombre de transferts gratuits disponibles pour cette journée (null = illimités lors de la 1ère création ; sinon 1 à 5 max). */
export function freeTransfersForPhase(s: AppState, phaseId: string): number | null {
  const target = s.phases.find((p) => p.id === phaseId);
  if (!target) return null;
  const ordered = [...s.phases].sort((a, b) => a.order_index - b.order_index);
  const firstSaved = ordered.find((p) => p.order_index < target.order_index && Boolean(s.squads[p.id]));
  if (!firstSaved) return null;

  let free = 0;
  for (const p of ordered) {
    if (p.order_index <= firstSaved.order_index) continue;
    if (p.order_index > target.order_index) break;
    free = Math.min(5, free + 1);
    if (p.order_index < target.order_index) {
      const used = s.squads[p.id]?.transfers_made ?? 0;
      free = Math.max(0, free - used);
    }
  }
  return free;
}

/** 1 transfert gratuit par journée (cumulable jusqu'à 5 max) ; chaque transfert supplémentaire coûte 4 points. */
export function transferPenalty(transfers: number, freeTransfers = 1): number {
  return Math.max(0, transfers - freeTransfers) * 4;
}

/** Seuls les titulaires (×2 pour le capitaine) et l'entraîneur rapportent des points, moins la pénalité de transferts. */
export function squadPoints(s: AppState, squad: Squad | undefined, phaseId: string) {
  if (!squad) return 0;
  const startersPts = squad.starters.reduce((sum, id) => {
    if (!id) return sum;
    const pts = playerPoints(s, id, phaseId);
    return sum + (id === squad.captain ? pts * 2 : pts);
  }, 0);
  const coachPts = squad.coach ? playerPoints(s, squad.coach, phaseId) : 0;
  return startersPts + coachPts - (squad.transfer_cost ?? 0);
}

export function squadCost(s: AppState, squad: Squad) {
  const index = getIndex(s);
  return [...squad.starters, squad.sub, squad.coach ?? null].reduce((sum, id) => sum + (id ? (index.player.get(id)?.price ?? 0) : 0), 0);
}

export function squadIsComplete(squad: Squad) {
  return squad.starters.length === 5 && squad.starters.every(Boolean) && Boolean(squad.sub) && Boolean(squad.coach);
}

export function squadError(s: AppState, squad: Squad): string | null {
  if (!squadIsComplete(squad)) return "Il te faut 1 gardien, 4 joueurs, 1 remplaçant et 1 entraîneur.";
  const index = getIndex(s);
  const gkStarters = squad.starters.filter((id) => id && index.player.get(id)?.position === "GK").length;
  if (gkStarters !== 1) return "Tu dois aligner exactement 1 gardien titulaire (et 4 joueurs de champ).";
  if (!squad.captain || !squad.starters.includes(squad.captain)) return "Choisis un capitaine (C) parmi tes 5 titulaires.";
  if (squad.coach && index.player.get(squad.coach)?.position !== "COACH") return "Choisis un entraîneur valide.";
  if (squadCost(s, squad) > BUDGET) return `Ton équipe dépasse le budget de ${BUDGET} M.`;
  return null;
}

/** Phase dont les matchs se jouent en ce moment (dernière deadline passée). */
export function currentPhase(s: AppState, now: number): Phase | undefined {
  return [...s.phases].reverse().find((p) => p.deadline_at <= now);
}

/** Prochaine phase encore modifiable. */
export function openPhase(s: AppState, now: number): Phase | undefined {
  return s.phases.find((p) => p.deadline_at > now);
}

export interface Standing {
  id: string;
  rank: number;
  name: string;
  team_name: string;
  points: number;
  me: boolean;
}

/** Classement général, ou d'une seule phase si `phaseId` est fourni. */
export function standings(s: AppState, phaseId?: string): Standing[] {
  if (s.mode === "supabase") {
    const phaseMap = phaseId ? s.phaseScores[phaseId] ?? {} : null;
    const rows = s.leaderboard.map((row) => ({
      id: row.id,
      name: row.name,
      team_name: row.team_name,
      points: phaseMap ? (phaseMap[row.id] ?? 0) : row.total_points,
      me: Boolean(s.user?.id && row.id === s.user.id),
    }));
    rows.sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
    return rows.map((row, i) => ({ ...row, rank: i + 1 }));
  }

  const phaseIds = phaseId ? [phaseId] : s.phases.map((p) => p.id);
  const rows = s.managers.map((m) => ({
    id: m.id,
    name: m.name,
    team_name: m.team_name,
    points: phaseIds.reduce((sum, id) => sum + squadPoints(s, m.squad, id), 0),
    me: false,
  }));
  if (s.user)
    rows.push({
      id: "me",
      name: s.user.name,
      team_name: s.teamName,
      points: phaseIds.reduce((sum, id) => sum + squadPoints(s, s.squads[id], id), 0),
      me: true,
    });
  rows.sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
  return rows.map((row, i) => ({ ...row, rank: i + 1 }));
}
