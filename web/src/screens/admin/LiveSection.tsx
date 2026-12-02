"use client";

import { useState } from "react";
import Crest from "@/components/Crest";
import { CheckIcon, ChevronIcon, UndoIcon } from "@/components/Icons";
import Jersey from "@/components/Jersey";
import { liveMinute } from "@/components/MatchRow";
import { EVENT_LABEL, POSITION_SHORT, fmtDay, fmtPoints, fmtTime, shortName } from "@/lib/format";
import { addEvent, finishMatch, getIndex, removeEvent, startMatch, toast, type AppState } from "@/lib/store";
import type { EventType, Match, Team } from "@/lib/types";
import { useNow } from "@/lib/useNow";

// Boutons d'action : une couleur par type pour les reconnaître d'un coup d'œil au bord du terrain.
const ACTIONS: { type: EventType; tone: string }[] = [
  { type: "goal", tone: "bg-marker text-black" },
  { type: "assist", tone: "bg-white/90 text-black" },
  { type: "yellow_card", tone: "bg-[#ffd21f] text-black" },
  { type: "red_card", tone: "bg-[#ff5247] text-black" },
  { type: "own_goal", tone: "bg-spray text-black" },
];

function MatchButton({ state, match, onOpen }: { state: AppState; match: Match; onOpen: () => void }) {
  const index = getIndex(state);
  const home = index.team.get(match.home_team_id)!;
  const away = index.team.get(match.away_team_id)!;
  const score = index.scores.get(match.id) ?? { home: 0, away: 0 };
  return (
    <li className="border-b border-white/8 last:border-0">
      <button onClick={onOpen} className="flex min-h-[62px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors active:bg-white/8">
        <span className="flex shrink-0 -space-x-2">
          <Crest team={home} size={30} />
          <Crest team={away} size={30} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">
            {home.name} <span className="text-dust">contre</span> {away.name}
          </span>
          <span className="block text-xs text-dust">
            {fmtDay(match.kickoff_at)} à {fmtTime(match.kickoff_at)}
          </span>
        </span>
        {match.status !== "scheduled" && (
          <span className="tabular font-display text-lg leading-none">
            {score.home} : {score.away}
          </span>
        )}
        <ChevronIcon size={17} className="text-dust" />
      </button>
    </li>
  );
}

function Console({ state, match, onBack }: { state: AppState; match: Match; onBack: () => void }) {
  const now = useNow();
  const index = getIndex(state);
  const teams = [index.team.get(match.home_team_id)!, index.team.get(match.away_team_id)!];
  const score = index.scores.get(match.id) ?? { home: 0, away: 0 };
  const rosters = teams.map((t) => state.players.filter((p) => p.team_id === t.id && p.position !== "COACH"));

  const [side, setSide] = useState(0);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [starters, setStarters] = useState<Set<string>>(() => new Set(rosters.flatMap((r) => r.slice(0, 5).map((p) => p.id))));
  const [confirmEnd, setConfirmEnd] = useState(false);

  const player = playerId ? index.player.get(playerId) : undefined;
  const log = (index.eventsByMatch.get(match.id) ?? []).filter((e) => e.event_type !== "participation").reverse();
  const startersPerTeam = rosters.map((r) => r.filter((p) => starters.has(p.id)).length);

  const teamSwitch = (
    <div className="segmented md:hidden" role="group" aria-label="Choisir l'équipe">
      {teams.map((t, i) => (
        <button key={t.id} onClick={() => setSide(i)} aria-pressed={side === i} className="h-11">
          <span className="flex items-center justify-center gap-2">
            <Crest team={t} size={22} /> {t.short_name}
          </span>
        </button>
      ))}
    </div>
  );

  const roster = (team: Team, i: number, mode: "lineup" | "pick") => (
    <div key={team.id} className={side === i ? "" : "hidden md:block"}>
      <h3 className="mb-2 hidden items-center gap-2 text-sm font-semibold md:flex">
        <Crest team={team} size={22} /> {team.name}
      </h3>
      <ul className="grid grid-cols-2 gap-2">
        {rosters[i].map((p) => {
          const on = mode === "lineup" ? starters.has(p.id) : playerId === p.id;
          return (
            <li key={p.id}>
              <button
                aria-pressed={on}
                onClick={() => {
                  if (mode === "pick") return setPlayerId(on ? null : p.id);
                  const nextSet = new Set(starters);
                  if (on) nextSet.delete(p.id);
                  else nextSet.add(p.id);
                  setStarters(nextSet);
                }}
                className={`flex min-h-[62px] w-full items-center gap-2.5 rounded-[18px] px-2.5 py-2 text-left transition-[transform,background-color,box-shadow] duration-200 active:scale-95 ${
                  on ? "bg-marker/20 shadow-[inset_0_0_0_2px_var(--color-marker)]" : "bg-white/8 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)]"
                }`}
              >
                <Jersey primary={team.kit_primary_color} secondary={team.kit_secondary_color} size={34} label={team.name} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{shortName(p.name)}</span>
                  <span className="block text-[11px] text-dust">{POSITION_SHORT[p.position]}</span>
                </span>
                {on && mode === "lineup" && <CheckIcon size={18} strokeWidth={3} className="text-marker" />}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );

  return (
    <div className="page-enter space-y-5">
      <button onClick={onBack} className="chip h-9 text-marker transition-transform active:scale-95">
        <ChevronIcon size={15} className="rotate-180" /> Tous les matchs
      </button>

      {/* Tableau d'affichage */}
      <div className="glass grid grid-cols-[1fr_auto_1fr] items-center gap-3 p-5">
        <div className="flex min-w-0 flex-col items-center gap-1.5 text-center">
          <Crest team={teams[0]} size={50} />
          <span className="w-full truncate text-[13px] font-semibold">{teams[0].name}</span>
        </div>
        <div className="text-center">
          <p className="tabular font-display text-[48px] leading-none">
            <span key={`h${score.home}`} className="bump">
              {score.home}
            </span>
            <span className="mx-1.5 text-white/35">:</span>
            <span key={`a${score.away}`} className="bump">
              {score.away}
            </span>
          </p>
          <p className="mt-2 text-xs font-semibold">
            {match.status === "live" ? (
              <span className="inline-flex items-center gap-1.5 text-spray">
                <span className="live-dot" /> En direct, {liveMinute(match, now)}&apos;
              </span>
            ) : match.status === "finished" ? (
              <span className="text-dust">Terminé</span>
            ) : (
              <span className="text-dust">Coup d&apos;envoi à {fmtTime(match.kickoff_at)}</span>
            )}
          </p>
        </div>
        <div className="flex min-w-0 flex-col items-center gap-1.5 text-center">
          <Crest team={teams[1]} size={50} />
          <span className="w-full truncate text-[13px] font-semibold">{teams[1].name}</span>
        </div>
      </div>

      {match.status === "scheduled" && (
        <>
          <div className="px-1">
            <h2 className="text-[19px] font-bold tracking-tight">Titulaires au coup d&apos;envoi</h2>
            <p className="text-sm text-dust">
              Coche les 5 joueurs de chaque équipe qui démarrent. Ils reçoivent {fmtPoints(state.scoring.participation)} points.
            </p>
          </div>
          {teamSwitch}
          <div className="md:grid md:grid-cols-2 md:gap-5">{teams.map((t, i) => roster(t, i, "lineup"))}</div>
          <button
            className="btn btn-primary w-full"
            disabled={startersPerTeam.some((n) => n !== 5)}
            onClick={() => {
              startMatch(match.id, [...starters]);
              toast("Coup d'envoi donné");
            }}
          >
            Donner le coup d&apos;envoi
          </button>
          {startersPerTeam.some((n) => n !== 5) && (
            <p className="text-center text-[13px] text-spray">{teams.map((t, i) => `${t.short_name} : ${startersPerTeam[i]} sur 5`).join("   ")}</p>
          )}
        </>
      )}

      {match.status === "live" && (
        <>
          <h2 className="px-1 text-[19px] font-bold tracking-tight">1. Choisis le joueur</h2>
          {teamSwitch}
          <div className="md:grid md:grid-cols-2 md:gap-5">{teams.map((t, i) => roster(t, i, "pick"))}</div>

          <h2 className="px-1 text-[19px] font-bold tracking-tight">
            2. Choisis l&apos;action{player && <span className="font-medium text-dust"> pour {shortName(player.name)}</span>}
          </h2>
          <div className="grid grid-cols-2 gap-2.5">
            {ACTIONS.map((a) => (
              <button
                key={a.type}
                disabled={!player}
                onClick={() => {
                  if (!player) return;
                  addEvent(match.id, player.id, a.type);
                  toast(`${EVENT_LABEL[a.type]} : ${shortName(player.name)}`);
                  setPlayerId(null);
                }}
                className={`flex min-h-[70px] flex-col items-start justify-center rounded-[22px] px-4 text-left font-bold shadow-[inset_0_1px_0_rgb(255_255_255/0.5)] transition-[transform,opacity] duration-200 ease-[var(--ease-spring)] active:scale-95 disabled:opacity-30 ${a.tone} ${
                  a.type === "goal" ? "col-span-2" : ""
                }`}
              >
                <span className="text-[17px] leading-tight">{EVENT_LABEL[a.type]}</span>
                <span className="tabular text-xs font-semibold opacity-65">{fmtPoints(state.scoring[a.type])} pts</span>
              </button>
            ))}
          </div>
        </>
      )}

      {/* Journal + annulation */}
      {match.status !== "scheduled" && (
        <section>
          <h2 className="mb-2.5 px-1 text-[19px] font-bold tracking-tight">Actions saisies</h2>
          {log.length === 0 ? (
            <p className="card p-4 text-sm text-dust">Aucune action pour l&apos;instant. Les buts et cartons apparaîtront ici.</p>
          ) : (
            <ul className="card overflow-hidden">
              {log.map((e) => {
                const p = index.player.get(e.player_id)!;
                return (
                  <li key={e.id} className="fade-in flex items-center gap-3 border-b border-white/8 px-4 py-2.5 last:border-0">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">
                        {EVENT_LABEL[e.event_type]}, {shortName(p.name)}
                      </span>
                      <span className="block text-xs text-dust">
                        {index.team.get(p.team_id)!.name}, {fmtPoints(e.points_awarded)} pts
                      </span>
                    </span>
                    <button
                      className="flex h-10 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-spray transition-colors hover:bg-white/8 active:bg-white/12"
                      onClick={() => {
                        removeEvent(e.id);
                        toast("Action annulée, points recalculés");
                      }}
                    >
                      <UndoIcon size={16} /> Annuler
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {match.status === "live" &&
        (confirmEnd ? (
          <div className="card fade-in space-y-3 p-4">
            <p className="text-sm">
              Terminer le match sur le score de{" "}
              <strong>
                {score.home} à {score.away}
              </strong>{" "}
              ? Les clean sheets sont attribués et le classement est mis à jour.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button className="btn btn-ghost" onClick={() => setConfirmEnd(false)}>
                Continuer le match
              </button>
              <button
                className="btn btn-primary"
                onClick={() => {
                  finishMatch(match.id);
                  setConfirmEnd(false);
                  toast("Match terminé");
                }}
              >
                Terminer le match
              </button>
            </div>
          </div>
        ) : (
          <button className="btn btn-danger w-full" onClick={() => setConfirmEnd(true)}>
            Terminer le match
          </button>
        ))}
    </div>
  );
}

/** Direct : liste des matchs, puis console de saisie du match choisi. */
export default function LiveSection({ state }: { state: AppState }) {
  const [matchId, setMatchId] = useState<string | null>(null);
  const match = state.matches.find((m) => m.id === matchId);
  if (match) return <Console key={match.id} state={state} match={match} onBack={() => setMatchId(null)} />;

  const byKickoff = [...state.matches].sort((a, b) => a.kickoff_at - b.kickoff_at);
  const groups: [string, Match[]][] = [
    ["En direct", byKickoff.filter((m) => m.status === "live")],
    ["À venir", byKickoff.filter((m) => m.status === "scheduled").slice(0, 8)],
    ["Terminés, à corriger si besoin", byKickoff.filter((m) => m.status === "finished").reverse().slice(0, 8)],
  ];
  return (
    <div className="space-y-5">
      {groups.map(
        ([title, list]) =>
          list.length > 0 && (
            <section key={title}>
              <h2 className="mb-2 px-1 text-sm font-semibold text-dust">{title}</h2>
              <ul className="card overflow-hidden">
                {list.map((m) => (
                  <MatchButton key={m.id} state={state} match={m} onOpen={() => setMatchId(m.id)} />
                ))}
              </ul>
            </section>
          ),
      )}
    </div>
  );
}
