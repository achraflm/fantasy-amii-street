"use client";

import { useMemo, useState } from "react";
import { POSITION_LABEL, POSITION_SHORT, fmtPrice } from "@/lib/format";
import { getIndex, type AppState } from "@/lib/store";
import type { Player, Position } from "@/lib/types";
import { SearchIcon } from "./Icons";
import Jersey from "./Jersey";
import Sheet from "./Sheet";

const FILTERS: (Position | "ALL")[] = ["ALL", "GK", "PLAYER"];

/** Liste de sélection d'un joueur : recherche, filtre par poste et par club. */
export default function PlayerPicker({
  state,
  title,
  takenIds,
  budgetLeft,
  lockedPosition,
  onPick,
  onClose,
}: {
  state: AppState;
  title: string;
  /** Joueurs déjà dans l'équipe. */
  takenIds: Set<string>;
  /** Budget disponible pour cette place (budget restant + prix du joueur remplacé). */
  budgetLeft: number;
  /** Poste imposé pour cette place (ex. GK pour le gardien, PLAYER pour les 4 joueurs de champ). */
  lockedPosition?: Position;
  onPick: (player: Player) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [position, setPosition] = useState<Position | "ALL">(lockedPosition ?? "ALL");
  const [teamId, setTeamId] = useState("");
  const index = getIndex(state);
  const activePosition: Position | "ALL" = lockedPosition ?? position;

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.players
      .filter((p) => (lockedPosition ? p.position === lockedPosition : p.position !== "COACH" && (activePosition === "ALL" || p.position === activePosition)))
      .filter((p) => !teamId || p.team_id === teamId)
      .filter((p) => !q || p.name.toLowerCase().includes(q) || index.team.get(p.team_id)!.name.toLowerCase().includes(q))
      .sort((a, b) => (index.total.get(b.id) ?? 0) - (index.total.get(a.id) ?? 0) || b.price - a.price);
  }, [state.players, index, query, lockedPosition, activePosition, teamId]);

  return (
    <Sheet title={title} onClose={onClose} tall>
      <div className="sticky top-0 z-10 -mx-5 space-y-2.5 bg-sheet/90 px-5 pt-1 pb-3 backdrop-blur-xl">
        <label className="relative block">
          <span className="sr-only">Chercher un joueur ou un club</span>
          <SearchIcon size={18} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-dust" />
          <input
            className="field pl-10"
            placeholder="Chercher un joueur ou un club"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div className="flex gap-2">
          {lockedPosition ? (
            <span className="flex h-9 flex-1 items-center rounded-full bg-white/10 px-3 text-xs font-semibold text-marker">
              Poste imposé : {POSITION_LABEL[lockedPosition]}
            </span>
          ) : (
            <div className="no-scrollbar flex flex-1 gap-1.5 overflow-x-auto" role="group" aria-label="Filtrer par poste">
              {FILTERS.map((f) => (
                <button
                  key={f}
                  onClick={() => setPosition(f)}
                  aria-pressed={position === f}
                  className={`h-9 shrink-0 rounded-full px-3 text-xs font-semibold transition-colors ${
                    position === f ? "bg-white/90 text-black" : "bg-white/10 text-dust"
                  }`}
                >
                  {f === "ALL" ? "Tous" : POSITION_SHORT[f]}
                </button>
              ))}
            </div>
          )}
          <select
            aria-label="Filtrer par club"
            className="h-9 max-w-[44%] rounded-full bg-sheet px-3 text-xs font-semibold text-chalk shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14)]"
            value={teamId}
            onChange={(e) => setTeamId(e.target.value)}
          >
            <option value="">Tous les clubs</option>
            {state.teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
        <p className="text-xs text-dust">
          Budget disponible pour cette place : <strong className="tabular text-chalk">{fmtPrice(budgetLeft)}</strong>
        </p>
      </div>

      {list.length === 0 && <p className="py-10 text-center text-sm text-dust">Aucun joueur ne correspond. Modifie ta recherche ou les filtres.</p>}
      <ul>
        {list.map((player) => {
          const team = index.team.get(player.team_id)!;
          const taken = takenIds.has(player.id);
          const tooExpensive = player.price > budgetLeft + 1e-9;
          return (
            <li key={player.id} className="border-b border-white/8 last:border-0">
              <button
                className="flex w-full items-center gap-3 py-2.5 text-left transition-transform active:scale-[0.98] disabled:opacity-40"
                disabled={taken || tooExpensive}
                onClick={() => onPick(player)}
              >
                <Jersey primary={team.kit_primary_color} secondary={team.kit_secondary_color} size={36} label={team.name} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{player.name}</span>
                  <span className="block truncate text-xs text-dust">
                    {taken ? "Déjà dans ton équipe" : tooExpensive ? "Hors budget" : `${POSITION_LABEL[player.position]}, ${team.name}`}
                  </span>
                </span>
                <span className="text-right">
                  <span className="tabular block font-bold">{fmtPrice(player.price)}</span>
                  <span className="tabular block text-xs text-dust">{index.total.get(player.id) ?? 0} pts</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
