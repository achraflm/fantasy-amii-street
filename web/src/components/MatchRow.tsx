"use client";

import { useState } from "react";
import { MATCH_MINUTES } from "@/lib/demo";
import { EVENT_LABEL, fmtTime, shortName } from "@/lib/format";
import { getIndex, type AppState } from "@/lib/store";
import type { EventType, Match } from "@/lib/types";
import Crest from "./Crest";

export function liveMinute(match: Match, now: number) {
  return Math.max(1, Math.min(MATCH_MINUTES, Math.floor((now - match.kickoff_at) / 60_000)));
}

const MARK: Partial<Record<EventType, string>> = {
  goal: "bg-chalk",
  own_goal: "bg-spray",
  yellow_card: "bg-marker",
  red_card: "bg-[#ff4b3e]",
};

/** Ligne de match : deux équipes, score, statut. Un appui déroule les faits de jeu. */
export default function MatchRow({ state, match, now }: { state: AppState; match: Match; now: number }) {
  const [open, setOpen] = useState(false);
  const index = getIndex(state);
  const home = index.team.get(match.home_team_id)!;
  const away = index.team.get(match.away_team_id)!;
  const score = index.scores.get(match.id) ?? { home: 0, away: 0 };
  const played = match.status !== "scheduled";
  const facts = (index.eventsByMatch.get(match.id) ?? []).filter((e) => e.event_type in MARK);

  return (
    <li className="border-b border-white/8 last:border-0">
      <button
        className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors enabled:active:bg-white/8 disabled:cursor-default"
        onClick={() => setOpen(!open)}
        disabled={!played}
        aria-expanded={played ? open : undefined}
      >
        <span className="w-[52px] shrink-0 text-xs font-semibold">
          {match.status === "live" ? (
            <span className="flex items-center gap-1.5 text-spray">
              <span className="live-dot" />
              <span className="tabular">{liveMinute(match, now)}&apos;</span>
            </span>
          ) : match.status === "finished" ? (
            <span className="text-dust">Terminé</span>
          ) : (
            <span className="tabular text-chalk">{fmtTime(match.kickoff_at)}</span>
          )}
        </span>
        <span className="min-w-0 flex-1 space-y-1.5">
          {[home, away].map((team, i) => {
            const mine = i === 0 ? score.home : score.away;
            const theirs = i === 0 ? score.away : score.home;
            const lost = match.status === "finished" && mine < theirs;
            return (
              <span key={team.id} className={`flex items-center gap-2.5 ${lost ? "text-dust" : ""}`}>
                <Crest team={team} size={30} />
                <span className="min-w-0 flex-1 truncate font-semibold">{team.name}</span>
                {played && (
                  <span key={mine} className="bump tabular font-display text-lg leading-none">
                    {mine}
                  </span>
                )}
              </span>
            );
          })}
        </span>
      </button>
      {open && played && (
        <ul className="fade-in space-y-1.5 px-4 pb-4 pl-[80px] text-[13px] text-dust">
          {facts.length === 0 && <li>Aucun but ni carton pour l&apos;instant.</li>}
          {facts.map((e) => {
            const player = index.player.get(e.player_id)!;
            const minute = Math.max(1, Math.min(MATCH_MINUTES, Math.round((e.created_at - match.kickoff_at) / 60_000)));
            return (
              <li key={e.id} className="flex items-center gap-2">
                <span className="tabular w-7 text-right">{minute}&apos;</span>
                <span className={`size-2.5 shrink-0 rounded-[2px] ${MARK[e.event_type]}`} />
                <span className="text-chalk">{shortName(player.name)}</span>
                <span className="truncate">
                  {EVENT_LABEL[e.event_type]}, {index.team.get(player.team_id)!.short_name}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}
