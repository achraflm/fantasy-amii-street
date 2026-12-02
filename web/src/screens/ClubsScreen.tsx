"use client";

import { useState } from "react";
import Crest from "@/components/Crest";
import Jersey from "@/components/Jersey";
import Sheet from "@/components/Sheet";
import { POSITION_LABEL, fmtPrice } from "@/lib/format";
import { getIndex, useStore } from "@/lib/store";
import type { Player, Team } from "@/lib/types";

/** Gardien d'abord, puis les joueurs de champ par nom. */
const byRole = (a: Player, b: Player) => Number(b.position === "GK") - Number(a.position === "GK") || a.name.localeCompare(b.name, "fr");

export default function ClubsScreen() {
  const state = useStore();
  const index = getIndex(state);
  const [team, setTeam] = useState<Team | null>(null);

  // Les équipes rangées par poule (A à H) ; celles sans poule tirée restent ensemble à la fin.
  const groups = new Map<string, Team[]>();
  for (const t of [...state.teams].sort((a, b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name, "fr"))) {
    groups.set(t.group, [...(groups.get(t.group) ?? []), t]);
  }
  const sections = [...groups].sort(([a], [b]) => Number(!a) - Number(!b));
  const hasGroups = sections.some(([letter]) => letter);

  const roster = team ? state.players.filter((p) => p.team_id === team.id) : [];
  const coach = roster.find((p) => p.position === "COACH");
  const squad = roster.filter((p) => p.position !== "COACH").sort(byRole);

  return (
    <div>
      <h1 className="text-[30px] font-bold tracking-tight">Les {state.teams.length} équipes</h1>
      <p className="mt-1 text-sm text-dust">
        {hasGroups ? "Rangées par poule. Touche une équipe pour voir son effectif et son entraîneur." : "Touche une équipe pour voir son effectif."}
      </p>

      {state.teams.length === 0 && <p className="card mt-5 p-5 text-sm text-dust">Les équipes seront affichées dès leur inscription.</p>}

      <div className="mt-5 grid gap-3 md:grid-cols-2">
        {sections.map(([letter, teams], s) => (
          <section key={letter || "sans-poule"} className="card pop p-3" style={{ animationDelay: `${Math.min(s, 8) * 45}ms` }}>
            <h2 className="mb-1 px-1.5 text-[15px] font-bold tracking-tight">{letter ? `Poule ${letter}` : hasGroups ? "Poule à tirer" : "Toutes les équipes"}</h2>
            <ul className="grid grid-cols-4 gap-1">
              {teams.map((t) => (
                <li key={t.id}>
                  <button
                    onClick={() => setTeam(t)}
                    className="flex w-full flex-col items-center gap-1.5 rounded-[18px] px-0.5 py-2.5 transition-[transform,background-color] hover:bg-white/8 active:scale-95"
                  >
                    <Crest team={t} size={54} />
                    <span className="line-clamp-2 min-h-[2.4em] text-center text-[11px] leading-tight font-semibold">{t.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {team && (
        <Sheet title={team.name} onClose={() => setTeam(null)}>
          <div className="mb-4 flex items-center gap-3">
            <Crest team={team} size={72} />
            <Jersey primary={team.kit_primary_color} secondary={team.kit_secondary_color} size={56} print={team.short_name} label="Maillot" />
            <p className="min-w-0 text-sm text-dust">
              {team.group && <span className="block font-semibold text-chalk">Poule {team.group}</span>}
              {squad.length} {squad.length > 1 ? "joueurs" : "joueur"}
            </p>
          </div>

          {coach && (
            <div className="mb-2 flex items-center justify-between gap-3 rounded-[18px] bg-white/8 px-3.5 py-2.5">
              <span className="min-w-0">
                <span className="block text-xs text-dust">Entraîneur</span>
                <span className="block truncate font-semibold">{coach.name}</span>
              </span>
              <span className="tabular font-display text-lg leading-none">
                {index.total.get(coach.id) ?? 0}
                <span className="ml-1 font-sans text-xs font-medium text-dust">pts</span>
              </span>
            </div>
          )}

          {squad.length === 0 ? (
            <p className="py-6 text-center text-sm text-dust">L&apos;effectif de cette équipe n&apos;est pas encore enregistré.</p>
          ) : (
            <ul>
              {squad.map((p) => (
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
          )}
        </Sheet>
      )}
    </div>
  );
}
