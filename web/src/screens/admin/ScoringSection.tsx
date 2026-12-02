"use client";

import { MinusIcon, PlusIcon } from "@/components/Icons";
import { SCORING } from "@/lib/demo";
import { EVENT_LABEL, fmtPoints } from "@/lib/format";
import { resetScoring, setScoring, toast, type AppState } from "@/lib/store";
import type { EventType } from "@/lib/types";

const ORDER: EventType[] = ["participation", "goal", "assist", "clean_sheet", "yellow_card", "red_card", "own_goal"];

/** Barème des points (table scoring_rules). */
export default function ScoringSection({ state }: { state: AppState }) {
  const changed = ORDER.some((type) => state.scoring[type] !== SCORING[type]);
  return (
    <div className="space-y-4">
      <p className="text-sm text-dust">
        Points attribués pour chaque action. Un changement s&apos;applique aux prochaines saisies : les actions déjà enregistrées gardent leurs points.
      </p>
      <ul className="card overflow-hidden">
        {ORDER.map((type) => {
          const points = state.scoring[type];
          return (
            <li key={type} className="flex items-center gap-3 border-b border-white/8 px-4 py-3 last:border-0">
              <span className="min-w-0 flex-1 font-semibold">{EVENT_LABEL[type]}</span>
              <button
                aria-label={`Retirer un point : ${EVENT_LABEL[type]}`}
                className="grid size-10 place-items-center rounded-full bg-white/10 transition-transform active:scale-90 disabled:opacity-35"
                disabled={points <= -10}
                onClick={() => setScoring(type, points - 1)}
              >
                <MinusIcon size={18} />
              </button>
              <span key={points} className={`bump tabular w-11 text-center font-display text-xl ${points < 0 ? "text-spray" : "text-marker"}`}>
                {fmtPoints(points)}
              </span>
              <button
                aria-label={`Ajouter un point : ${EVENT_LABEL[type]}`}
                className="grid size-10 place-items-center rounded-full bg-white/10 transition-transform active:scale-90 disabled:opacity-35"
                disabled={points >= 10}
                onClick={() => setScoring(type, points + 1)}
              >
                <PlusIcon size={18} />
              </button>
            </li>
          );
        })}
      </ul>
      <button
        className="btn btn-ghost w-full"
        disabled={!changed}
        onClick={() => {
          resetScoring();
          toast("Barème d'origine rétabli");
        }}
      >
        Rétablir le barème d&apos;origine
      </button>
    </div>
  );
}
