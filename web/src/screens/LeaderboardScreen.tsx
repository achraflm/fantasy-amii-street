"use client";

import { useState } from "react";
import { SearchIcon } from "@/components/Icons";
import { currentPhase, standings, useStore, type Standing } from "@/lib/store";
import { useNow } from "@/lib/useNow";

const PAGE = 25;

/** Couronne gribouillée au marqueur, comme sur les affiches. */
function Crown() {
  return (
    <svg width="26" height="20" viewBox="0 0 26 20" fill="none" aria-hidden className="absolute -top-3.5 -left-1 -rotate-12">
      <path
        d="M3 17c-.5-4-1-8-1.500-13 2.500 2.500 4.500 4.500 6.500 6.500C9.500 7 11 4 13 1.500c1.500 3 3 6 4.500 9 2-2 4-4.500 6-6.500-.5 4.500-1 9-2 13-6-.8-12-.6-18.500 0Z"
        stroke="#f6e92e"
        strokeWidth="2.200"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

function Row({ row }: { row: Standing }) {
  return (
    <li className={`flex items-center gap-3 border-b border-white/8 px-4 py-3 last:border-0 ${row.me ? "bg-marker/12" : ""}`}>
      <span className="tabular relative w-9 shrink-0 font-display text-lg leading-none text-dust">
        {row.rank === 1 && <Crown />}
        <span className={row.rank <= 3 ? "text-chalk" : ""}>{row.rank}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{row.team_name}</span>
        <span className="block truncate text-xs text-dust">{row.me ? "Toi" : row.name}</span>
      </span>
      <span className="tabular font-display text-lg leading-none">{row.points}</span>
    </li>
  );
}

export default function LeaderboardScreen() {
  const state = useStore();
  const now = useNow();
  const current = currentPhase(state, now);
  const [scope, setScope] = useState<"general" | "phase">("general");
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE);

  const table = standings(state, scope === "phase" ? current?.id : undefined);
  const me = table.find((row) => row.me);
  const q = query.trim().toLowerCase();
  const filtered = q ? table.filter((row) => row.name.toLowerCase().includes(q) || row.team_name.toLowerCase().includes(q)) : table;
  const visible = filtered.slice(0, shown);

  return (
    <div className="stagger mx-auto max-w-2xl">
      <div>
        <h1 className="text-[30px] font-bold tracking-tight">Classement</h1>
        <p className="text-sm text-dust">{table.length > 1 ? `${table.length} équipes en lice` : table.length === 1 ? "1 équipe en lice" : "Aucune équipe inscrite"}</p>
        <div className="segmented mt-3" role="group" aria-label="Période du classement">
          {(
            [
              ["general", "Général"],
              ["phase", current?.short ?? "Phase"],
            ] as const
          ).map(([value, label]) => (
            <button key={value} onClick={() => setScope(value)} aria-pressed={scope === value}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <label className="relative mt-3 block">
        <span className="sr-only">Chercher un participant ou une équipe</span>
        <SearchIcon size={18} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-dust" />
        <input
          className="field pl-10"
          placeholder="Chercher un participant ou une équipe"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setShown(PAGE);
          }}
        />
      </label>

      {filtered.length === 0 ? (
        <p className="card mt-4 p-5 text-sm text-dust">
          {q ? `Personne ne correspond à « ${query} ».` : "Personne n'est encore inscrit. Le classement s'ouvrira avec la première équipe enregistrée."}
        </p>
      ) : (
        <ol className="card mt-4 overflow-hidden">
          {visible.map((row) => (
            <Row key={row.id} row={row} />
          ))}
        </ol>
      )}

      {filtered.length > shown && (
        <button className="btn btn-ghost mt-3 w-full" onClick={() => setShown(shown + PAGE)}>
          Afficher les {Math.min(PAGE, filtered.length - shown)} suivants
        </button>
      )}

      {/* Ma position, toujours visible */}
      {me && !q && me.rank > shown && (
        <ol className="glass-bar sticky bottom-[calc(88px+var(--safe-bottom))] z-20 mt-3 overflow-hidden rounded-[22px] md:bottom-4">
          <Row row={me} />
        </ol>
      )}
    </div>
  );
}
