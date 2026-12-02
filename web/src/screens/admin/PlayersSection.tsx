"use client";

import { useState } from "react";
import { ChevronIcon, MinusIcon, PlusIcon } from "@/components/Icons";
import Crest from "@/components/Crest";
import Jersey from "@/components/Jersey";
import Select from "@/components/Select";
import Sheet from "@/components/Sheet";
import { POSITION_LABEL, POSITION_SHORT, fmtPrice } from "@/lib/format";
import {
  MAX_TEAM_COACHES,
  MAX_TEAM_PLAYERS,
  addPlayer,
  deletePlayer,
  getIndex,
  toast,
  updatePlayer,
  type AppState,
} from "@/lib/store";
import type { Player, Position } from "@/lib/types";

const POSITIONS: Position[] = ["GK", "PLAYER", "COACH"];
const MIN_PRICE = 0;
const MAX_PRICE = 9;

function PlayerEditor({
  player,
  teamName,
  canAddPlayer,
  canAddCoach,
  onSave,
  onDelete,
  onClose,
}: {
  player: Player | null;
  teamName: string;
  canAddPlayer: boolean;
  canAddCoach: boolean;
  onSave: (p: Pick<Player, "name" | "position" | "price">) => Promise<string | null>;
  onDelete?: () => Promise<string | null>;
  onClose: () => void;
}) {
  const defaultPos: Position = player?.position ?? (!canAddPlayer && canAddCoach ? "COACH" : "PLAYER");
  const [name, setName] = useState(player?.name ?? "");
  const [position, setPosition] = useState<Position>(defaultPos);
  const [price, setPrice] = useState(player?.price ?? 5);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const posDisabled = (pos: Position) => {
    if (pos === "COACH") return !canAddCoach && player?.position !== "COACH";
    return !canAddPlayer && (!player || player.position === "COACH");
  };

  return (
    <Sheet title={player ? "Modifier le membre" : `Ajouter à ${teamName}`} onClose={onClose}>
      <form
        className="space-y-5"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim() || busy) return;
          setBusy(true);
          setError(null);
          const err = await onSave({ name: name.trim(), position, price });
          setBusy(false);
          if (err) setError(err);
        }}
      >
        <label className="block text-sm font-semibold">
          Nom complet
          <input
            className="field mt-1.5 font-normal"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Prénom Nom"
            autoComplete="off"
            required
          />
        </label>

        <div>
          <p className="mb-1.5 text-sm font-semibold">Poste</p>
          <div className="segmented" role="group" aria-label="Poste">
            {POSITIONS.map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={position === p}
                disabled={posDisabled(p)}
                onClick={() => setPosition(p)}
                title={POSITION_LABEL[p]}
                className="disabled:opacity-35"
              >
                {POSITION_SHORT[p]}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-dust">
            Quota par équipe : {MAX_TEAM_PLAYERS} joueurs (Gardien / Joueur) + {MAX_TEAM_COACHES} entraîneur max.
          </p>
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

        {error && (
          <p role="alert" className="text-sm text-spray">
            {error}
          </p>
        )}

        <button className="btn btn-primary w-full" disabled={!name.trim() || busy}>
          {busy ? "Enregistrement…" : player ? "Enregistrer" : "Ajouter"}
        </button>

        {player && onDelete && (
          <div className="border-t border-white/10 pt-4">
            {confirmDelete ? (
              <div className="fade-in space-y-2.5">
                <p className="text-center text-xs text-spray">Supprimer définitivement {player.name} de {teamName} ?</p>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setConfirmDelete(false)}>
                    Annuler
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      setError(null);
                      const err = await onDelete();
                      setBusy(false);
                      if (err) {
                        setError(err);
                        setConfirmDelete(false);
                      }
                    }}
                  >
                    Confirmer
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className="btn btn-danger w-full" disabled={busy} onClick={() => setConfirmDelete(true)}>
                Supprimer de l&apos;équipe
              </button>
            )}
          </div>
        )}
      </form>
    </Sheet>
  );
}

/** Joueurs : CRUD complet de l'effectif de chaque équipe (max 6 joueurs + 1 coach). */
export default function PlayersSection({ state }: { state: AppState }) {
  const index = getIndex(state);
  const [teamId, setTeamId] = useState(state.teams[0]?.id ?? "");
  const [editing, setEditing] = useState<Player | "new" | null>(null);
  const team = index.team.get(teamId) ?? state.teams[0];
  if (!team) {
    return <p className="card p-4 text-sm text-dust">Aucune équipe enregistrée en base pour le moment.</p>;
  }

  const roster = state.players
    .filter((p) => p.team_id === team.id)
    .sort((a, b) => {
      const rank = (pos: Position) => (pos === "GK" ? 0 : pos === "PLAYER" ? 1 : 2);
      return rank(a.position) - rank(b.position) || a.name.localeCompare(b.name);
    });

  const nbPlayers = roster.filter((p) => p.position !== "COACH").length;
  const nbCoaches = roster.filter((p) => p.position === "COACH").length;
  const canAddPlayer = nbPlayers < MAX_TEAM_PLAYERS;
  const canAddCoach = nbCoaches < MAX_TEAM_COACHES;
  const canAddAny = canAddPlayer || canAddCoach;

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-1.5 text-sm font-semibold">Équipe</p>
        <Select
          label="Équipe"
          value={team.id}
          onChange={setTeamId}
          options={state.teams.map((t) => ({ value: t.id, label: t.name, icon: <Crest team={t} size={26} /> }))}
        />
      </div>

      {/* Indicateur des quotas (max 6 joueurs + 1 coach) */}
      <div className="card grid grid-cols-2 divide-x divide-white/10 py-3 text-center">
        <div>
          <p className={`tabular font-display text-[22px] leading-none ${nbPlayers > MAX_TEAM_PLAYERS ? "text-spray" : "text-chalk"}`}>
            {nbPlayers} / {MAX_TEAM_PLAYERS}
          </p>
          <p className="mt-1 text-[11px] text-dust">Joueurs (Gardien + Champ)</p>
        </div>
        <div>
          <p className={`tabular font-display text-[22px] leading-none ${nbCoaches > MAX_TEAM_COACHES ? "text-spray" : "text-marker"}`}>
            {nbCoaches} / {MAX_TEAM_COACHES}
          </p>
          <p className="mt-1 text-[11px] text-dust">Entraîneur</p>
        </div>
      </div>

      {(nbPlayers > MAX_TEAM_PLAYERS || nbCoaches > MAX_TEAM_COACHES) && (
        <p role="alert" className="rounded-[16px] bg-spray/15 px-3.5 py-2.5 text-xs font-semibold text-spray">
          Cette équipe dépasse le quota autorisé ({MAX_TEAM_PLAYERS} joueurs + {MAX_TEAM_COACHES} coach). Touche un membre en trop pour le supprimer.
        </p>
      )}

      <ul key={team.id} className="card fade-in overflow-hidden">
        {roster.length === 0 ? (
          <li className="p-4 text-sm text-dust">Aucun joueur enregistré pour cette équipe.</li>
        ) : (
          roster.map((p) => (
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
          ))
        )}
      </ul>

      <button className="btn btn-ghost w-full" disabled={!canAddAny} onClick={() => setEditing("new")}>
        <PlusIcon size={18} />
        {canAddAny
          ? canAddPlayer && canAddCoach
            ? "Ajouter un joueur ou un coach"
            : canAddCoach
              ? "Ajouter l'entraîneur (1/1)"
              : "Ajouter un joueur"
          : `Effectif complet (${MAX_TEAM_PLAYERS} joueurs + ${MAX_TEAM_COACHES} coach)`}
      </button>

      {editing && (
        <PlayerEditor
          key={editing === "new" ? "new" : editing.id}
          player={editing === "new" ? null : editing}
          teamName={team.name}
          canAddPlayer={canAddPlayer}
          canAddCoach={canAddCoach}
          onClose={() => setEditing(null)}
          onSave={async (values) => {
            if (editing === "new") {
              const res = await addPlayer(team.id, values.name, values.position, values.price);
              if (!res.ok) return res.error ?? "Ajout impossible.";
              toast(values.position === "COACH" ? "Entraîneur ajouté" : "Joueur ajouté");
            } else {
              const res = await updatePlayer(editing.id, values);
              if (!res.ok) return res.error ?? "Modification impossible.";
              toast("Enregistré");
            }
            setEditing(null);
            return null;
          }}
          onDelete={
            editing === "new"
              ? undefined
              : async () => {
                  const res = await deletePlayer(editing.id);
                  if (!res.ok) return res.error ?? "Suppression impossible.";
                  toast("Membre supprimé");
                  setEditing(null);
                  return null;
                }
          }
        />
      )}
    </div>
  );
}
