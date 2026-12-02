"use client";

import { MATCH_MINUTES } from "@/lib/demo";
import { shortName } from "@/lib/format";
import { getIndex, type AppState } from "@/lib/store";
import type { Match } from "@/lib/types";
import Crest from "./Crest";
import { liveMinute } from "./MatchRow";

/** Match en direct dans un panneau de verre : la barre de lecture devient le temps de jeu. */
export default function LiveWidget({ state, match, now }: { state: AppState; match: Match; now: number }) {
  const index = getIndex(state);
  const home = index.team.get(match.home_team_id)!;
  const away = index.team.get(match.away_team_id)!;
  const score = index.scores.get(match.id) ?? { home: 0, away: 0 };
  const minute = liveMinute(match, now);
  const scorers = (index.eventsByMatch.get(match.id) ?? [])
    .filter((e) => e.event_type === "goal")
    .map((e) => shortName(index.player.get(e.player_id)!.name));

  return (
    <section className="glass p-5" aria-label={`En direct : ${home.name} ${score.home}, ${away.name} ${score.away}`}>
      <p className="flex items-center gap-2 text-xs font-semibold text-spray">
        <span className="live-dot" /> {home.group && home.group === away.group ? `En direct, poule ${home.group}` : "En direct"}
      </p>
      <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="flex min-w-0 flex-col items-center gap-1.5 text-center">
          <Crest team={home} size={50} />
          <span className="w-full truncate text-[13px] font-semibold">{home.name}</span>
        </div>
        <p className="tabular font-display text-[44px] leading-none">
          <span key={`h${score.home}`} className="bump">
            {score.home}
          </span>
          <span className="mx-1.5 text-white/35">:</span>
          <span key={`a${score.away}`} className="bump">
            {score.away}
          </span>
        </p>
        <div className="flex min-w-0 flex-col items-center gap-1.5 text-center">
          <Crest team={away} size={50} />
          <span className="w-full truncate text-[13px] font-semibold">{away.name}</span>
        </div>
      </div>
      <div className="mt-4 flex items-center gap-2.5 text-[11px] font-medium text-dust">
        <span className="tabular w-6 text-chalk">{minute}&apos;</span>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
          <div
            className="sheen h-full rounded-full bg-gradient-to-r from-spray to-marker transition-[width] duration-700"
            style={{ width: `${(minute / MATCH_MINUTES) * 100}%` }}
          />
        </div>
        <span className="tabular">{MATCH_MINUTES}&apos;</span>
      </div>
      {scorers.length > 0 && <p className="mt-3 truncate text-xs text-dust">Buteurs : {scorers.join(", ")}</p>}
    </section>
  );
}
