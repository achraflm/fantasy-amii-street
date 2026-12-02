"use client";

import { useState } from "react";
import Crest from "@/components/Crest";
import Jersey from "@/components/Jersey";
import Sheet from "@/components/Sheet";
import { POSITION_LABEL, fmtPrice } from "@/lib/format";
import { getIndex, useStore } from "@/lib/store";
import type { Team } from "@/lib/types";

export default function ClubsScreen() {
  const state = useStore();
  const index = getIndex(state);
  const [team, setTeam] = useState<Team | null>(null);

  return (
    <div>
      <h1 className="text-[30px] font-bold tracking-tight">Les 32 équipes</h1>
      <p className="mt-1 text-sm text-dust">Touche une équipe pour voir son effectif et les points de ses joueurs.</p>

      <ul className="mt-5 grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
        {state.teams.map((t, i) => (
          <li key={t.id}>
            <button
              onClick={() => setTeam(t)}
              className="card pop flex aspect-square w-full flex-col items-center justify-center gap-1.5 px-1.5 transition-transform active:scale-95"
              style={{ animationDelay: `${Math.min(i, 14) * 28}ms` }}
            >
              <Crest team={t} size={66} />
              <span className="line-clamp-1 text-center text-[11.5px] leading-tight font-semibold">{t.name}</span>
            </button>
          </li>
        ))}
      </ul>

      {team && (
        <Sheet title={team.name} onClose={() => setTeam(null)}>
          <div className="mb-3 flex items-center gap-3">
            <Crest team={team} size={72} />
            <Jersey primary={team.kit_primary_color} secondary={team.kit_secondary_color} size={56} print={team.short_name} label="Maillot" />
            <p className="text-sm text-dust">Poule {team.group}</p>
          </div>
          <ul>
            {state.players
              .filter((p) => p.team_id === team.id)
              .map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 border-b border-white/8 py-2.5 last:border-0">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{p.name}</span>
                    <span className="block text-xs text-dust">
                      {POSITION_LABEL[p.position]}, {fmtPrice(p.price)}
                    </span>
                  </span>
                  <span className="tabular font-display text-lg leading-none">
                    {index.total.get(p.id) ?? 0}
                    <span className="ml-1 font-sans text-xs font-medium text-dust">pts</span>
                  </span>
                </li>
              ))}
          </ul>
        </Sheet>
      )}
    </div>
  );
}
