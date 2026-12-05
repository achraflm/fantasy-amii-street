"use client";

import { MinusIcon, PlusIcon } from "@/components/Icons";
import { SCORING } from "@/lib/demo";
import { SCORING_RULES, fmtPoints } from "@/lib/format";
import { resetScoring, setScoring, toast, type AppState } from "@/lib/store";

/** Barème des points (table scoring_rules). */
export default function ScoringSection({ state }: { state: AppState }) {
  const changed = SCORING_RULES.some(({ key }) => state.scoring[key] !== SCORING[key]);
  return (
    <div className="space-y-4">
      <p className="text-sm text-dust">
        Points attribués pour chaque action. Un changement s&apos;applique aux prochaines saisies : les actions déjà enregistrées gardent leurs points.
      </p>
      <ul className="card overflow-hidden">
        {SCORING_RULES.map(({ key: type, label, detail }) => {
          const points = state.scoring[type];
          return (
            <li key={type} className="flex items-center gap-3 border-b border-white/8 px-4 py-3 last:border-0">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{label}</span>
                <span className="block text-xs text-dust">{detail}</span>
              </span>
              <button
                aria-label={`Retirer un point : ${label}`}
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
                aria-label={`Ajouter un point : ${label}`}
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
