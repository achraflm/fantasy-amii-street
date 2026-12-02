"use client";

import Link from "next/link";
import { useState } from "react";
import CountUp from "@/components/CountUp";
import { BellIcon, ChevronIcon, LockIcon, PlusIcon, SwapIcon } from "@/components/Icons";
import CoachSuit from "@/components/CoachSuit";
import Jersey from "@/components/Jersey";
import Pitch, { PITCH_H, PITCH_W, project } from "@/components/Pitch";
import PlayerPicker from "@/components/PlayerPicker";
import Sheet from "@/components/Sheet";
import { BUDGET } from "@/lib/demo";
import { EVENT_LABEL, POSITION_LABEL, fmtCost, fmtCountdown, fmtPoints, fmtPrice, shortName } from "@/lib/format";
import {
  countTransfers,
  currentPhase,
  freeTransfersForPhase,
  getIndex,
  isAnnounced,
  openPhase,
  previousSquad,
  saveSquad,
  squadCost,
  squadError,
  squadPoints,
  standings,
  toast,
  transferPenalty,
  useStore,
  type AppState,
} from "@/lib/store";
import type { EventType, Phase, Squad } from "@/lib/types";
import { useNow } from "@/lib/useNow";

const EMPTY: Squad = { starters: [null, null, null, null, null], sub: null, coach: null, captain: null };
const PRESEASON_PHASE: Phase = {
  id: "preseason",
  name: "Avant-saison · Journée 1",
  short: "Avant-saison",
  order_index: 1,
  deadline_at: Number.MAX_SAFE_INTEGER,
};
const GK_SLOT = 4;
const SUB = 5;
const COACH_SLOT = 6;

// Place des 5 titulaires sur le terrain en perspective (x sur la largeur, d en profondeur, 1 = but du fond).
// Gardien devant son but, puis deux lignes de deux joueurs : un 1-2-2.
const SPOTS = [
  { x: 0.25, d: 0.2 },
  { x: -0.24, d: 0.52 },
  { x: 0.24, d: 0.52 },
  { x: -0.25, d: 0.2 },
  { x: 0, d: 0.9 },
].map(({ x, d }) => {
  const p = project(x, d);
  return { left: (p.x / PITCH_W) * 100, top: (p.y / PITCH_H) * 100 };
});

const getSlot = (squad: Squad, slot: number) => (slot === COACH_SLOT ? (squad.coach ?? null) : slot === SUB ? squad.sub : squad.starters[slot]);
function withSlot(squad: Squad, slot: number, id: string | null): Squad {
  if (slot === COACH_SLOT) return { ...squad, coach: id };
  if (slot === SUB) return { ...squad, sub: id };
  const oldId = squad.starters[slot];
  const starters = squad.starters.map((s, i) => (i === slot ? id : s));
  // Si le capitaine est remplacé, on transmet le brassard au nouveau joueur (ou au 1er titulaire).
  let captain = squad.captain ?? null;
  if (oldId && captain === oldId) captain = id ?? starters.find(Boolean) ?? null;
  if (!captain && id) captain = id;
  return { ...squad, starters, captain };
}

function Token({
  state,
  playerId,
  phase,
  showPoints,
  onClick,
  bench = false,
  emptyLabel = "Ajouter",
  disabled = false,
  highlight = false,
  dimmed = false,
  isCaptain = false,
}: {
  state: AppState;
  playerId: string | null;
  phase: Phase;
  showPoints: boolean;
  onClick: () => void;
  bench?: boolean;
  emptyLabel?: string;
  disabled?: boolean;
  highlight?: boolean;
  dimmed?: boolean;
  isCaptain?: boolean;
}) {
  const index = getIndex(state);
  const player = playerId ? index.player.get(playerId) : undefined;
  const ring = highlight
    ? "ring-2 ring-marker shadow-[0_0_26px_rgb(246_233_46/0.55)]"
    : "shadow-[0_6px_16px_-6px_rgb(0_0_0/0.6)]";

  if (!player) {
    return (
      <button
        onClick={onClick}
        disabled={disabled}
        className={`flex w-[78px] flex-col items-center overflow-hidden rounded-[10px] transition-[transform,opacity] active:scale-90 disabled:opacity-60 ${dimmed ? "opacity-40" : ""}`}
      >
        <span className="grid h-[52px] w-full place-items-center rounded-t-[10px] border border-b-0 border-dashed border-white/45 bg-black/15 text-white">
          <PlusIcon size={20} />
        </span>
        <span className="w-full bg-white/85 py-[3px] text-center text-[10.5px] leading-tight font-bold text-black">{emptyLabel}</span>
        <span className="w-full bg-wall/85 py-[2px] text-center text-[10px] leading-tight font-semibold text-dust">{disabled ? "Vide" : "Choisir"}</span>
      </button>
    );
  }
  const team = index.team.get(player.team_id)!;
  const points = index.byPhase.get(`${phase.id}:${player.id}`) ?? 0;
  const fixture = state.matches.find(
    (m) => m.phase_id === phase.id && (m.home_team_id === player.team_id || m.away_team_id === player.team_id),
  );
  const opponent = fixture
    ? index.team.get(fixture.home_team_id === player.team_id ? fixture.away_team_id : fixture.home_team_id)
    : undefined;
  const matchNotStarted = !fixture || fixture.status === "scheduled";
  const home = fixture?.home_team_id === player.team_id;

  const displayedPts = isCaptain ? points * 2 : points;
  // Bandeau du bas : prix dans Transferts ; sinon adversaire (avant le match) ou points (pendant / après).
  const scored = showPoints && !matchNotStarted && !bench;
  const badge = !showPoints
    ? fmtCost(player.price)
    : matchNotStarted
      ? opponent
        ? `${opponent.short_name} (${home ? "D" : "E"})`
        : "Pas de match"
      : bench
        ? "Banc"
        : String(displayedPts);

  return (
    <button
      onClick={onClick}
      aria-label={`${player.name}, ${team.name}${isCaptain ? ", capitaine" : ""}`}
      className={`pop relative flex w-[78px] flex-col items-center rounded-[10px] transition-[transform,opacity] active:scale-90 ${ring} ${dimmed ? "opacity-40" : ""}`}
    >
      {isCaptain && (
        <span
          aria-hidden
          className="absolute -top-1.5 -left-1.5 z-10 grid size-[20px] place-items-center rounded-full bg-gradient-to-br from-spray to-marker text-[10.5px] font-black text-black shadow-[0_2px_8px_rgb(0_0_0/0.45)] ring-2 ring-white/90"
        >
          C
        </span>
      )}
      <span className="grid h-[52px] w-full place-items-center rounded-t-[10px] bg-gradient-to-b from-white/22 to-white/8">
        {player.position === "COACH" ? (
          <CoachSuit team={team} size={46} />
        ) : (
          <Jersey
            primary={team.kit_primary_color}
            secondary={team.kit_secondary_color}
            size={46}
            print={team.short_name}
            logo={team.logo_url}
            label={team.name}
          />
        )}
      </span>
      <span className="w-full truncate bg-white px-1 py-[3px] text-center text-[10.5px] leading-tight font-bold text-black">{shortName(player.name)}</span>
      <span
        className={`tabular w-full truncate rounded-b-[10px] px-1 py-[2px] text-center text-[10.5px] leading-tight font-bold ${
          scored ? "bg-wall text-marker" : "bg-wall/85 text-chalk"
        }`}
      >
        {badge}
      </span>
    </button>
  );
}

export default function TeamScreen() {
  const state = useStore();
  const now = useNow();
  const index = getIndex(state);
  const phases = state.phases;
  const current = currentPhase(state, now);
  const next = openPhase(state, now);

  const [section, setSection] = useState<"team" | "transfers">("team");
  const [phaseId, setPhaseId] = useState<string | undefined>(undefined);
  const [drafts, setDrafts] = useState<Record<string, Squad>>({});
  const [slot, setSlot] = useState<number | null>(null);
  const [picking, setPicking] = useState(false);
  const [swappingSub, setSwappingSub] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  if (!state.user) {
    return (
      <div className="card mx-auto mt-6 max-w-md p-6 text-center">
        <h1 className="text-xl font-bold tracking-tight">Connecte-toi pour composer ton équipe</h1>
        <p className="mt-2 text-sm text-dust">Ton équipe et tes points sont liés à ton compte.</p>
        <Link href="/connexion" className="btn btn-primary mt-5">
          Se connecter
        </Link>
      </div>
    );
  }
  // Même si aucune journée n'est encore programmée en base, on permet d'initialiser son équipe librement.
  const effectivePhases = phases.length ? phases : [PRESEASON_PHASE];
  const activePhase =
    section === "transfers"
      ? (next ?? effectivePhases[effectivePhases.length - 1])
      : (effectivePhases.find((p) => p.id === phaseId) ?? current ?? next ?? effectivePhases[0]);

  const phaseIdx = effectivePhases.findIndex((p) => p.id === activePhase.id);
  const prevPhase = phaseIdx > 0 ? effectivePhases[phaseIdx - 1] : undefined;
  const nextPhase = phaseIdx < effectivePhases.length - 1 ? effectivePhases[phaseIdx + 1] : undefined;

  const locked = activePhase.deadline_at <= now;
  // Journée pas encore annoncée (pas de calendrier) : l'équipe se compose librement, la vraie deadline viendra avec l'annonce.
  const announced = isAnnounced(state, activePhase.id);
  const prevSaved = previousSquad(state, activePhase.id);
  const saved = state.squads[activePhase.id] ?? prevSaved ?? EMPTY;
  const draft = locked ? saved : (drafts[activePhase.id] ?? saved);
  const dirty = !locked && (JSON.stringify(draft) !== JSON.stringify(saved) || !state.squads[activePhase.id]);
  const cost = squadCost(state, draft);
  const left = BUDGET - cost;
  const error = squadError(state, draft);
  const points = squadPoints(state, draft, activePhase.id);

  // Calcul des transferts (1 transfert gratuit / journée, cumulable jusqu'à 5 max ; -4 pts au-delà ; illimité à la création initiale).
  const freeTransfers = freeTransfersForPhase(state, activePhase.id);
  const isInitialSetup = freeTransfers === null;
  const transfersCount = locked ? (saved.transfers_made ?? 0) : countTransfers(prevSaved, draft);
  const penalty = locked ? (saved.transfer_cost ?? 0) : isInitialSetup ? 0 : transferPenalty(transfersCount, freeTransfers);

  // Stats FPL de la journée affichée (Moyenne, Record, Total, Rang, Transferts).
  const phaseTable = standings(state, activePhase.id);
  const avgPoints = phaseTable.length ? Math.round(phaseTable.reduce((s, r) => s + r.points, 0) / phaseTable.length) : 0;
  const highestPoints = phaseTable.length ? phaseTable[0].points : 0;
  const myRank = phaseTable.find((r) => r.me)?.rank;

  const update = (squad: Squad) => setDrafts({ ...drafts, [activePhase.id]: squad });
  const close = () => {
    setSlot(null);
    setPicking(false);
  };
  const subPlayer = draft.sub ? index.player.get(draft.sub) : undefined;
  const isSwapTarget = (i: number) => {
    if (!swappingSub || !subPlayer) return false;
    return subPlayer.position === "GK" ? i === GK_SLOT : i !== GK_SLOT;
  };
  const openSlot = (i: number) => {
    if (swappingSub && subPlayer) {
      if (i < SUB && isSwapTarget(i)) {
        const outId = draft.starters[i];
        const outPlayer = outId ? index.player.get(outId) : undefined;
        const nextCaptain = outId && draft.captain === outId ? draft.sub : draft.captain;
        update({
          ...draft,
          starters: draft.starters.map((s, idx) => (idx === i ? draft.sub : s)),
          sub: outId,
          captain: nextCaptain,
        });
        setSwappingSub(false);
        toast(outPlayer ? `${shortName(subPlayer.name)} remplace ${shortName(outPlayer.name)}` : `${shortName(subPlayer.name)} entre en jeu`);
        return;
      }
      if (i === SUB) {
        setSwappingSub(false);
        return;
      }
      return;
    }
    setSlot(i);
    // Sur une place vide en mode création/transfert, ouvrir directement le sélecteur de joueur.
    setPicking(canTransfer && !getSlot(draft, i));
  };

  const selectedId = slot === null ? null : getSlot(draft, slot);
  const selected = selectedId ? index.player.get(selectedId) : undefined;
  const takenIds = new Set([...draft.starters, draft.sub, draft.coach ?? null].filter((id): id is string => Boolean(id)));
  // Avant la 1ère journée (création initiale), on peut composer et modifier librement son équipe sur les deux onglets.
  const canTransfer = !locked && (section === "transfers" || isInitialSetup);

  return (
    <div className="mx-auto max-w-xl">
      <div>
        <h1 className="truncate text-[30px] font-bold tracking-tight">{state.teamName}</h1>

        {/* Onglets Mon équipe / Transferts */}
        <div className="segmented mt-3" role="group" aria-label="Section">
          <button
            onClick={() => {
              setSection("team");
              setSwappingSub(false);
              close();
            }}
            aria-pressed={section === "team"}
          >
            Mon équipe
          </button>
          <button
            onClick={() => {
              setSection("transfers");
              setSwappingSub(false);
              close();
            }}
            aria-pressed={section === "transfers"}
          >
            Transferts
          </button>
        </div>
      </div>

      {/* En-tête façon Fantasy Premier League : < Journée X > + barre de stats */}
      {section === "team" && (
        <div key={activePhase.id} className="fade-in mt-4">
          <div className="flex items-center justify-between gap-3">
            <button
              aria-label="Journée précédente"
              disabled={!prevPhase}
              onClick={() => prevPhase && setPhaseId(prevPhase.id)}
              className="grid size-10 place-items-center rounded-full bg-white/10 text-chalk transition-transform active:scale-90 disabled:opacity-25"
            >
              <ChevronIcon size={18} className="rotate-180" />
            </button>
            <div className="text-center">
              <p className="text-lg font-bold tracking-tight">{activePhase.short}</p>
              <p className="text-xs text-dust">
                {locked ? "Équipe verrouillée" : announced ? `Verrouillage dans ${fmtCountdown(activePhase.deadline_at - now)}` : "Pas encore annoncée, équipe modifiable"}
              </p>
            </div>
            <button
              aria-label="Journée suivante"
              disabled={!nextPhase}
              onClick={() => nextPhase && setPhaseId(nextPhase.id)}
              className="grid size-10 place-items-center rounded-full bg-white/10 text-chalk transition-transform active:scale-90 disabled:opacity-25"
            >
              <ChevronIcon size={18} />
            </button>
          </div>

          {/* Barre de stats FPL (Moyenne · Record · Total Points · Rang · Transferts) */}
          <div className="card mt-3.5 grid grid-cols-[1fr_1fr_1.35fr_1fr_1fr] items-center gap-1 px-2 py-3 text-center">
            <div>
              <p className="tabular font-display text-[22px] leading-none">{avgPoints}</p>
              <p className="mt-1 text-[10.5px] text-dust">Moyenne</p>
            </div>
            <div>
              <p className="tabular font-display text-[22px] leading-none">{highestPoints}</p>
              <p className="mt-1 text-[10.5px] text-dust">Record</p>
            </div>
            <div className="rounded-[18px] bg-gradient-to-br from-spray via-[#ff8c5a] to-marker px-2 py-2.5 text-black shadow-[0_10px_28px_-6px_rgb(255_79_190/0.55)]">
              <p className="tabular font-display text-[32px] leading-none">
                <CountUp value={points} />
              </p>
              <p className="mt-0.5 text-[10.5px] font-bold opacity-80">Total pts</p>
            </div>
            <div>
              <p className="tabular font-display text-[22px] leading-none">{myRank ? `#${myRank}` : "—"}</p>
              <p className="mt-1 text-[10.5px] text-dust">Rang</p>
            </div>
            <div>
              <p className="tabular font-display text-[22px] leading-none">
                {transfersCount}
                {penalty > 0 && <span className="ml-0.5 font-sans text-[11px] font-bold text-spray">(-{penalty})</span>}
              </p>
              <p className="mt-1 text-[10.5px] text-dust">Transferts</p>
            </div>
          </div>

          {!locked && (
            <div className="mt-3 flex items-center justify-between gap-3 px-1 text-xs text-dust">
              <span>Touche un joueur pour échanger avec le banc.</span>
              <button className="shrink-0 font-semibold text-marker" onClick={() => setSection("transfers")}>
                Faire un transfert →
              </button>
            </div>
          )}
        </div>
      )}

      {/* En-tête Transferts : budget, deadline, 1 transfert gratuit / -4 pts */}
      {section === "transfers" && (
        <div key={`tr-${activePhase.id}`} className="fade-in mt-4 space-y-3">
          {locked ? (
            <div className="card flex items-center gap-3 p-4 text-sm text-dust">
              <LockIcon size={18} className="shrink-0 text-marker" />
              Ton équipe est verrouillée pour la journée en cours et sera reprise telle quelle pour la suivante. Tu pourras la modifier dès que la prochaine journée sera annoncée : tu recevras une notification.
            </div>
          ) : (
            <>
              <div className="flex items-end justify-between gap-3 text-[13px] text-dust">
                <p>
                  <span className={`tabular block font-display text-[30px] leading-none ${left < 0 ? "text-spray" : "text-chalk"}`}>
                    {fmtPrice(Math.abs(left))}
                  </span>
                  <span className="mt-1 block">{left < 0 ? "au-dessus du budget" : `restants sur ${BUDGET} M`}</span>
                </p>
                {announced ? (
                  <p className="text-right">
                    <strong className="tabular block text-base font-semibold text-chalk">{fmtCountdown(activePhase.deadline_at - now)}</strong>
                    {activePhase.short} · avant verrouillage
                  </p>
                ) : (
                  <p className="text-right">
                    <strong className="block text-base font-semibold text-chalk">Deadline à venir</strong>
                    {activePhase.short} pas encore annoncée
                  </p>
                )}
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/12">
                <div
                  className={`h-full rounded-full transition-[width] duration-500 ease-[var(--ease-out-soft)] ${
                    left < 0 ? "bg-spray" : "bg-gradient-to-r from-spray to-marker"
                  }`}
                  style={{ width: `${Math.min(100, (cost / BUDGET) * 100)}%` }}
                />
              </div>

              <div className="card grid grid-cols-3 divide-x divide-white/10 py-3 text-center">
                <div>
                  <p className="tabular font-display text-[22px] leading-none text-marker">
                    {isInitialSetup ? "∞" : Math.max(0, freeTransfers - transfersCount)}
                  </p>
                  <p className="mt-1 text-[11px] text-dust">
                    {isInitialSetup ? "Création libre" : freeTransfers > 1 ? `Gratuits (sur ${freeTransfers})` : "Transfert gratuit"}
                  </p>
                </div>
                <div>
                  <p className="tabular font-display text-[22px] leading-none">{transfersCount}</p>
                  <p className="mt-1 text-[11px] text-dust">Effectués</p>
                </div>
                <div>
                  <p className={`tabular font-display text-[22px] leading-none ${penalty > 0 ? "text-spray" : "text-chalk"}`}>
                    {penalty > 0 ? `-${penalty} pts` : "0 pt"}
                  </p>
                  <p className="mt-1 text-[11px] text-dust">Pénalité</p>
                </div>
              </div>
              <p className="px-1 text-xs text-dust">
                {isInitialSetup
                  ? "Première composition : tu peux choisir tous tes joueurs gratuitement."
                  : "1 transfert gratuit par journée (cumulable jusqu'à 5 max si non utilisé). Chaque transfert supplémentaire coûte -4 pts."}
              </p>
            </>
          )}
        </div>
      )}

      {!locked && !announced && (
        <div className="fade-in mt-3 flex gap-3 rounded-[20px] bg-white/8 px-4 py-3 text-[13px] text-dust shadow-[inset_0_0_0_1px_rgb(255_255_255/0.1)]">
          <BellIcon size={18} className="mt-0.5 shrink-0 text-marker" />
          <p>
            {state.squads[activePhase.id]
              ? "Ton équipe est enregistrée. Tu recevras une notification quand la journée sera annoncée, avec sa deadline ; d'ici là, modifie-la autant que tu veux."
              : "Compose ton équipe dès maintenant : elle sera enregistrée et prête pour l'annonce de la journée. Aucune pénalité avant le début du tournoi."}
          </p>
        </div>
      )}

      {/* Bandeau de sélection du joueur à remplacer (mode échange banc -> terrain) */}
      {swappingSub && subPlayer && (
        <div className="fade-in mt-3 flex items-center justify-between gap-3 rounded-[20px] bg-gradient-to-r from-spray/20 to-marker/20 px-4 py-2.5 shadow-[inset_0_0_0_1px_rgb(255_79_190/0.45)]">
          <p className="text-xs font-semibold text-chalk">
            Clique sur {subPlayer.position === "GK" ? "le gardien" : "un joueur encadré"} pour faire entrer{" "}
            <span className="text-marker">{shortName(subPlayer.name)}</span>
          </p>
          <button className="shrink-0 text-xs font-bold text-spray" onClick={() => setSwappingSub(false)}>
            Annuler
          </button>
        </div>
      )}

      {/* Terrain en perspective (même rendu dans Mon équipe et Transferts) */}
      <div className="mt-4 overflow-hidden rounded-[26px] shadow-[0_24px_60px_-24px_rgb(0_0_0/0.7)] ring-1 ring-white/12">
        {/* Panneaux au bord du terrain */}
        <div className="flex h-9 items-center justify-around bg-gradient-to-r from-spray via-[#9b5cff] to-sky px-3" aria-hidden>
          {/* eslint-disable-next-line @next/next/no-img-element -- petit logo décoratif déjà en cache */}
          <img src="/brand/logo.webp" alt="" width={70} height={20} className="h-5 w-auto drop-shadow" />
          <span className="text-[11px] font-black tracking-tight text-white/95">Fantasy</span>
          {/* eslint-disable-next-line @next/next/no-img-element -- petit logo décoratif déjà en cache */}
          <img src="/brand/logo.webp" alt="" width={70} height={20} className="h-5 w-auto drop-shadow" />
        </div>

        <div className="relative w-full" style={{ aspectRatio: `${PITCH_W} / ${PITCH_H}` }}>
          <Pitch />
          {SPOTS.map((spot, i) => (
            <div key={i} className="absolute -translate-x-1/2 -translate-y-1/2 md:scale-[1.22]" style={{ left: `${spot.left}%`, top: `${spot.top}%` }}>
              <Token
                key={draft.starters[i] ?? "vide"}
                state={state}
                playerId={draft.starters[i]}
                phase={activePhase}
                showPoints={section === "team"}
                disabled={!canTransfer}
                highlight={isSwapTarget(i)}
                dimmed={swappingSub && !isSwapTarget(i)}
                isCaptain={Boolean(draft.starters[i] && draft.captain === draft.starters[i])}
                emptyLabel={i === GK_SLOT ? "Gardien" : "Joueur"}
                onClick={() => openSlot(i)}
              />
            </div>
          ))}
        </div>

        {/* Banc : entraîneur (il marque selon le résultat) et remplaçant (il ne marque pas) */}
        <div className="border-t border-white/15 bg-gradient-to-b from-[#0d4a33]/90 via-[#0b2e22]/90 to-wall/90 px-4 pt-2.5 pb-4">
          <div className="grid grid-cols-[auto_1fr_auto] items-center gap-3 md:gap-6">
            {/* Zone technique, à gauche du terrain */}
            <div className="flex flex-col items-center gap-1.5 rounded-[16px] border border-dashed border-white/25 bg-black/15 px-2.5 pt-1.5 pb-2.5 md:[&>button]:scale-110">
              <span className="text-[10.5px] font-bold text-white/80">Entraîneur</span>
              <Token
                key={draft.coach ?? "vide-coach"}
                state={state}
                playerId={draft.coach ?? null}
                phase={activePhase}
                showPoints={section === "team"}
                disabled={!canTransfer}
                emptyLabel="Entraîneur"
                onClick={() => openSlot(COACH_SLOT)}
              />
            </div>

            <p className="text-center text-[11px] leading-snug text-white/70">
              L&apos;entraîneur marque selon le résultat : nul +1, victoire +2, +1 par 2 buts d&apos;écart. Le remplaçant ne marque pas.
            </p>

            {/* Banc des remplaçants, à droite */}
            <div className="flex flex-col items-center gap-1.5 px-1 pt-1.5 pb-2.5 md:[&>button]:scale-110">
              <span className="text-[10.5px] font-bold text-white/80">Remplaçant</span>
              <Token
                key={draft.sub ?? "vide"}
                state={state}
                playerId={draft.sub}
                phase={activePhase}
                showPoints={section === "team"}
                disabled={!canTransfer}
                highlight={swappingSub}
                emptyLabel="Banc"
                onClick={() => openSlot(SUB)}
                bench
              />
            </div>
          </div>
          {!locked && (
            <p className="mt-2.5 text-center text-[11.5px] leading-snug text-white/70">
              Touche le remplaçant pour l&apos;échanger avec un titulaire du même poste, sans transfert.
            </p>
          )}
        </div>
      </div>

      {/* Barre d'enregistrement */}
      {!locked && !dirty && (
        <p className="mt-4 text-center text-[13px] text-dust">
          {section === "transfers"
            ? "Touche un joueur, le gardien ou l'entraîneur pour le remplacer."
            : announced
              ? "Équipe enregistrée. Sans changement de ta part, elle est reprise telle quelle pour la journée suivante."
              : "Équipe enregistrée."}
        </p>
      )}
      {dirty && (
        <div className="toast-in glass-bar sticky bottom-[calc(88px+var(--safe-bottom))] z-20 mt-4 rounded-[28px] p-2.5 md:bottom-4">
          {error && <p className="px-2 pt-1 pb-2 text-center text-[13px] text-spray">{error}</p>}
          {!error && saveError && <p className="px-2 pt-1 pb-2 text-center text-[13px] text-spray">{saveError}</p>}
          {!error && !saveError && penalty > 0 && (
            <p className="px-2 pt-1 pb-2 text-center text-[13px] font-semibold text-spray">
              {transfersCount} transferts : pénalité de -{penalty} pts sur {activePhase.short}
            </p>
          )}
          <div className="flex gap-2">
            <button
              className="btn btn-ghost shrink-0 px-4"
              disabled={saving}
              onClick={() => {
                setSaveError(null);
                setDrafts((d) => {
                  const copy = { ...d };
                  delete copy[activePhase.id];
                  return copy;
                });
              }}
            >
              Annuler
            </button>
            <button
              className="btn btn-primary flex-1"
              disabled={Boolean(error) || saving}
              onClick={async () => {
                setSaving(true);
                setSaveError(null);
                const res = await saveSquad(activePhase.id, draft);
                setSaving(false);
                if (!res.ok) {
                  setSaveError(res.error ?? "Enregistrement refusé par le serveur.");
                  toast(res.error ?? "Enregistrement impossible", "error");
                  return;
                }
                setDrafts({});
                toast(penalty > 0 ? `Équipe enregistrée (-${penalty} pts)` : "Équipe enregistrée");
              }}
            >
              {saving
                ? "Enregistrement…"
                : section === "transfers"
                  ? penalty > 0
                    ? `Valider (-${penalty} pts)`
                    : "Valider les transferts"
                  : "Enregistrer"}
            </button>
          </div>
        </div>
      )}

      {/* Fiche joueur / entraîneur */}
      {slot !== null && selected && !picking && (
        <Sheet title={selected.name} onClose={close}>
          {(() => {
            const team = index.team.get(selected.team_id)!;
            const tally = new Map<EventType, { count: number; points: number }>();
            for (const e of state.events) {
              if (e.player_id !== selected.id || index.match.get(e.match_id)?.phase_id !== activePhase.id) continue;
              const t = tally.get(e.event_type) ?? { count: 0, points: 0 };
              tally.set(e.event_type, { count: t.count + 1, points: t.points + e.points_awarded });
            }

            // Match précédent joué par l'équipe du joueur (priorité aux phases avant activePhase, sinon dernier match joué)
            const playedMatches = state.matches
              .filter((m) => (m.home_team_id === selected.team_id || m.away_team_id === selected.team_id) && m.status !== "scheduled")
              .sort((a, b) => b.kickoff_at - a.kickoff_at);
            const lastMatch = playedMatches.find((m) => m.phase_id !== activePhase.id) ?? playedMatches[0];
            const lastMatchPts = lastMatch
              ? state.events
                  .filter((e) => e.match_id === lastMatch.id && e.player_id === selected.id)
                  .reduce((sum, e) => sum + e.points_awarded, 0)
              : null;
            const lastOpp = lastMatch
              ? index.team.get(lastMatch.home_team_id === selected.team_id ? lastMatch.away_team_id : lastMatch.home_team_id)
              : undefined;
            const lastScore = lastMatch ? (index.scores.get(lastMatch.id) ?? { home: 0, away: 0 }) : undefined;
            const lastPhase = lastMatch ? state.phases.find((p) => p.id === lastMatch.phase_id) : undefined;

            return (
              <>
                <div className="flex items-center gap-4">
                  <Jersey primary={team.kit_primary_color} secondary={team.kit_secondary_color} size={64} print={team.short_name} label={team.name} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{team.name}</p>
                    <p className="text-sm text-dust">
                      {POSITION_LABEL[selected.position]}, {selected.price > 0 ? fmtPrice(selected.price) : "gratuit"}
                    </p>
                  </div>
                  <p className="tabular text-right font-display text-[32px] leading-none">
                    {index.total.get(selected.id) ?? 0}
                    <span className="block font-sans text-xs font-medium tracking-normal text-dust">pts au total</span>
                  </p>
                </div>

                {/* Stat du match précédent */}
                <div className="mt-4 flex items-center justify-between gap-3 rounded-[18px] bg-white/8 px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-dust">Match précédent</p>
                    <p className="truncate text-sm font-semibold">
                      {lastMatch && lastOpp && lastScore
                        ? `${lastPhase ? `${lastPhase.short} · ` : ""}vs ${lastOpp.name} (${lastScore.home} - ${lastScore.away})`
                        : "Aucun match joué"}
                    </p>
                  </div>
                  <p className={`tabular shrink-0 font-display text-[24px] leading-none ${(lastMatchPts ?? 0) < 0 ? "text-spray" : "text-marker"}`}>
                    {lastMatchPts === null ? "—" : `${lastMatchPts} pts`}
                  </p>
                </div>

                <h3 className="mt-5 mb-1.5 text-sm font-semibold">Points sur la {activePhase.short.toLowerCase()}</h3>
                {tally.size === 0 ? (
                  <p className="text-sm text-dust">Pas encore de points sur cette phase.</p>
                ) : (
                  <ul className="text-sm">
                    {[...tally].map(([type, t]) => (
                      <li key={type} className="flex justify-between border-b border-white/10 py-2.5 last:border-0">
                        <span>
                          {EVENT_LABEL[type]}
                          {t.count > 1 && <span className="text-dust"> × {t.count}</span>}
                        </span>
                        <span className={`tabular font-bold ${t.points < 0 ? "text-spray" : ""}`}>{fmtPoints(t.points)}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {!locked && (
                  <div className="mt-5 grid gap-2.5">
                    {slot < SUB &&
                      (draft.captain === selected.id ? (
                        <p className="flex items-center justify-center gap-2 rounded-[18px] bg-marker/15 px-4 py-2.5 text-sm font-semibold text-marker">
                          <span className="grid size-5 place-items-center rounded-full bg-gradient-to-br from-spray to-marker text-[11px] font-black text-black">
                            C
                          </span>
                          Capitaine actuel (points ×2)
                        </p>
                      ) : (
                        <button
                          className="btn btn-primary"
                          onClick={() => {
                            update({ ...draft, captain: selected.id });
                            close();
                            toast(`${shortName(selected.name)} est capitaine (×2)`);
                          }}
                        >
                          <span className="grid size-5 place-items-center rounded-full bg-black text-[11px] font-black text-marker">C</span>
                          Nommer capitaine (points ×2)
                        </button>
                      ))}

                    {canTransfer ? (
                      <button className={slot < SUB && draft.captain !== selected.id ? "btn btn-ghost" : "btn btn-primary"} onClick={() => setPicking(true)}>
                        Transférer / Remplacer
                      </button>
                    ) : (
                      <button
                        className="btn btn-ghost"
                        onClick={() => {
                          setSection("transfers");
                          setPicking(true);
                        }}
                      >
                        Remplacer dans Transferts
                      </button>
                    )}

                    {slot < SUB && draft.sub && index.player.get(draft.sub)?.position === selected.position && (
                      <button
                        className="btn btn-ghost"
                        onClick={() => {
                          const nextCaptain = draft.captain === selected.id ? draft.sub : draft.captain;
                          update({
                            ...draft,
                            starters: draft.starters.map((s, i) => (i === slot ? draft.sub : s)),
                            sub: selected.id,
                            captain: nextCaptain,
                          });
                          close();
                        }}
                      >
                        <SwapIcon size={18} /> Échanger avec le remplaçant
                      </button>
                    )}
                    {slot === SUB && (
                      <button
                        className="btn btn-primary"
                        onClick={() => {
                          close();
                          setSwappingSub(true);
                        }}
                      >
                        <SwapIcon size={18} /> {selected.position === "GK" ? "Remplacer le gardien" : "Faire entrer dans l'équipe"}
                      </button>
                    )}

                    {canTransfer && (
                      <button
                        className="btn btn-danger"
                        onClick={() => {
                          update(withSlot(draft, slot, null));
                          close();
                        }}
                      >
                        Retirer de l&apos;équipe
                      </button>
                    )}
                  </div>
                )}
              </>
            );
          })()}
        </Sheet>
      )}

      {slot !== null && picking && (
        <PlayerPicker
          state={state}
          title={
            slot === COACH_SLOT
              ? "Choisir l'entraîneur"
              : slot === SUB
                ? "Choisir le remplaçant"
                : slot === GK_SLOT
                  ? "Choisir le gardien"
                  : "Choisir un joueur"
          }
          takenIds={takenIds}
          budgetLeft={left + (selected?.price ?? 0)}
          lockedPosition={slot === COACH_SLOT ? "COACH" : slot === SUB ? undefined : slot === GK_SLOT ? "GK" : "PLAYER"}
          onClose={close}
          onPick={(player) => {
            update(withSlot(draft, slot, player.id));
            close();
          }}
        />
      )}
    </div>
  );
}
