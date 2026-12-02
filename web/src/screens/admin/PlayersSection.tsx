"use client";

import { useState } from "react";
import { ChevronIcon, MinusIcon, PlusIcon } from "@/components/Icons";
import Jersey from "@/components/Jersey";
import Sheet from "@/components/Sheet";
import { POSITION_LABEL, POSITION_SHORT, fmtPrice } from "@/lib/format";
import { addPlayer, getIndex, toast, updatePlayer, type AppState } from "@/lib/store";
import type { Player, Position } from "@/lib/types";

const POSITIONS: Position[] = ["GK", "PLAYER", "COACH"];
const MIN_PRICE = 0;
const MAX_PRICE = 9;

function PlayerEditor({ player, teamName, onSave, onClose }: { player: Player | null; teamName: string; onSave: (p: Pick<Player, "name" | "position" | "price">) => void; onClose: () => void }) {
  const [name, setName] = useState(player?.name ?? "");
  const [position, setPosition] = useState<Position>(player?.position ?? "PLAYER");
  const [price, setPrice] = useState(player?.price ?? 5);

  return (
    <Sheet title={player ? "Modifier le joueur" : `Nouveau joueur, ${teamName}`} onClose={onClose}>
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) onSave({ name: name.trim(), position, price });
        }}
      >
        <label className="block text-sm font-semibold">
          Nom complet
          <input className="field mt-1.5 font-normal" value={name} onChange={(e) => setName(e.target.value)} placeholder="Prénom Nom" autoComplete="off" required />
        </label>

        <div>
          <p className="mb-1.5 text-sm font-semibold">Poste</p>
          <div className="segmented" role="group" aria-label="Poste">
            {POSITIONS.map((p) => (
              <button key={p} type="button" aria-pressed={position === p} onClick={() => setPosition(p)} title={POSITION_LABEL[p]}>
                {POSITION_SHORT[p]}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold">
            Prix
            <span className="block text-xs font-normal text-dust">Par pas de 0,5 M</span>
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Baisser le prix"
              className="grid size-11 place-items-center rounded-full bg-white/10 transition-transform active:scale-90 disabled:opacity-35"
              disabled={price <= MIN_PRICE}
              onClick={() => setPrice(price - 0.5)}
            >
              <MinusIcon size={18} />
            </button>
            <span key={price} className="bump tabular w-[76px] text-center font-display text-[22px]">
              {fmtPrice(price)}
            </span>
            <button
              type="button"
              aria-label="Augmenter le prix"
              className="grid size-11 place-items-center rounded-full bg-white/10 transition-transform active:scale-90 disabled:opacity-35"
              disabled={price >= MAX_PRICE}
              onClick={() => setPrice(price + 0.5)}
            >
              <PlusIcon size={18} />
            </button>
          </div>
        </div>

        <button className="btn btn-primary w-full" disabled={!name.trim()}>
          {player ? "Enregistrer" : "Ajouter le joueur"}
        </button>
      </form>
    </Sheet>
  );
}

/** Joueurs : effectif de chaque équipe, poste et prix. */
export default function PlayersSection({ state }: { state: AppState }) {
  const index = getIndex(state);
  const [teamId, setTeamId] = useState(state.teams[0]?.id ?? "");
  const [editing, setEditing] = useState<Player | "new" | null>(null);
  const team = index.team.get(teamId) ?? state.teams[0];
  if (!team) {
    return <p className="card p-4 text-sm text-dust">Aucune équipe enregistrée en base pour le moment.</p>;
  }
  const roster = state.players.filter((p) => p.team_id === team.id);

  return (
    <div className="space-y-4">
      <label className="block text-sm font-semibold">
        Équipe
        <select className="field mt-1.5 font-normal" value={teamId} onChange={(e) => setTeamId(e.target.value)}>
          {state.teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>

      <ul key={teamId} className="card fade-in overflow-hidden">
        {roster.map((p) => (
          <li key={p.id} className="border-b border-white/8 last:border-0">
            <button onClick={() => setEditing(p)} className="flex w-full items-center gap-3.5 px-4 py-3 text-left transition-colors active:bg-white/8">
              <Jersey primary={team.kit_primary_color} secondary={team.kit_secondary_color} size={36} label={team.name} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{p.name}</span>
                <span className="block text-xs text-dust">
                  {POSITION_LABEL[p.position]}, {index.total.get(p.id) ?? 0} pts
                </span>
              </span>
              <span className="tabular font-semibold">{fmtPrice(p.price)}</span>
              <ChevronIcon size={17} className="text-dust" />
            </button>
          </li>
        ))}
      </ul>

      <button className="btn btn-ghost w-full" onClick={() => setEditing("new")}>
        <PlusIcon size={18} /> Ajouter un joueur
      </button>

      {editing && (
        <PlayerEditor
          key={editing === "new" ? "new" : editing.id}
          player={editing === "new" ? null : editing}
          teamName={team.name}
          onClose={() => setEditing(null)}
          onSave={(values) => {
            if (editing === "new") {
              addPlayer(teamId, values.name, values.position, values.price);
              toast("Joueur ajouté");
            } else {
              updatePlayer(editing.id, values);
              toast("Joueur enregistré");
            }
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}
