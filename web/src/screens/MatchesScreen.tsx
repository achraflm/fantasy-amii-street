"use client";

import { useState } from "react";
import MatchRow from "@/components/MatchRow";
import { fmtDay, fmtTime } from "@/lib/format";
import { currentPhase, useStore } from "@/lib/store";
import type { Match } from "@/lib/types";
import { useNow } from "@/lib/useNow";

export default function MatchesScreen() {
  const state = useStore();
  const now = useNow();
  const [phaseId, setPhaseId] = useState<string | undefined>(undefined);
  const phase = state.phases.find((p) => p.id === phaseId) ?? currentPhase(state, now) ?? state.phases[0];

  const matches = state.matches.filter((m) => m.phase_id === phase?.id).sort((a, b) => a.kickoff_at - b.kickoff_at);
  const days = new Map<string, Match[]>();
  for (const m of matches) {
    const key = fmtDay(m.kickoff_at);
    days.set(key, [...(days.get(key) ?? []), m]);
  }

  return (
    <div className="stagger mx-auto max-w-2xl">
      <h1 className="text-[30px] font-bold tracking-tight">Matchs</h1>

      <div className="no-scrollbar -mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 pb-1" role="group" aria-label="Choisir la phase">
        {state.phases.map((p) => (
          <button
            key={p.id}
            onClick={() => setPhaseId(p.id)}
            aria-pressed={p.id === phase?.id}
            className={`h-9 shrink-0 rounded-full px-4 text-[13px] font-semibold transition-colors ${
              p.id === phase?.id ? "bg-white/90 text-black" : "bg-white/10 text-dust"
            }`}
          >
            {p.short}
          </button>
        ))}
      </div>

      {phase && (
        <p className="mt-4 text-sm text-dust">
          {phase.name}.{" "}
          {phase.deadline_at > now
            ? `Équipes à valider avant le ${fmtDay(phase.deadline_at).toLowerCase()} à ${fmtTime(phase.deadline_at)}.`
            : "Les équipes sont verrouillées pour cette phase."}
        </p>
      )}

      {matches.length === 0 && (
        <div className="card mt-4 p-5">
          <p className="font-semibold">{phase ? "Affiche à venir" : "Calendrier à venir"}</p>
          <p className="mt-1 text-sm text-dust">
            {phase
              ? "Les rencontres de cette phase seront connues à la fin de la phase précédente."
              : "Les matchs apparaîtront ici dès que l'organisation aura publié la première journée."}
          </p>
        </div>
      )}

      {[...days].map(([day, list]) => (
        <section key={day} className="mt-6">
          <h2 className="mb-2 px-1 text-sm font-semibold text-dust">{day}</h2>
          <ul className="card overflow-hidden">
            {list.map((m) => (
              <MatchRow key={m.id} state={state} match={m} now={now} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
