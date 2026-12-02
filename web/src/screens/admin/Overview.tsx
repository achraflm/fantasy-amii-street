"use client";

import { useState } from "react";
import CountUp from "@/components/CountUp";
import { ChevronIcon } from "@/components/Icons";
import { fmtCountdown, fmtDay, fmtTime } from "@/lib/format";
import { openPhase, resetDemo, type AppState } from "@/lib/store";
import { useNow } from "@/lib/useNow";
import type { AdminSection } from "../AdminScreen";

/** Vue d'ensemble : chiffres du tournoi et raccourcis vers ce qu'il reste à faire. */
export default function Overview({ state, go }: { state: AppState; go: (section: AdminSection) => void }) {
  const now = useNow();
  const [confirmReset, setConfirmReset] = useState(false);
  const next = openPhase(state, now);
  const live = state.matches.filter((m) => m.status === "live").length;
  const finished = state.matches.filter((m) => m.status === "finished").length;
  const withLogo = state.teams.filter((t) => t.logo_url).length;

  // Effectifs : joueurs et entraîneurs se comptent à part, et une équipe peut ne pas encore avoir rendu sa liste.
  const coaches = state.players.filter((p) => p.position === "COACH");
  const fieldCount = state.players.length - coaches.length;
  const staffed = new Set(state.players.filter((p) => p.position !== "COACH").map((p) => p.team_id));
  const coached = new Set(coaches.map((p) => p.team_id));
  const noRoster = state.teams.filter((t) => !staffed.has(t.id));
  const noCoach = state.teams.filter((t) => staffed.has(t.id) && !coached.has(t.id));
  const rosterDetail = noRoster.length
    ? `Effectif manquant : ${noRoster.map((t) => t.short_name).join(", ")}`
    : noCoach.length
      ? `Sans entraîneur : ${noCoach.map((t) => t.short_name).join(", ")}`
      : `${fieldCount} joueurs et ${coaches.length} entraîneurs enregistrés`;

  const participantCount = state.mode === "supabase" ? state.leaderboard.length : state.managers.length + (state.user ? 1 : 0);

  const tiles: { label: string; value: number; suffix?: string; section: AdminSection }[] = [
    { label: "Participants inscrits", value: participantCount, section: "overview" },
    { label: live > 1 ? "Matchs en direct" : "Match en direct", value: live, section: "live" },
    { label: "Matchs terminés", value: finished, suffix: `sur ${state.matches.length}`, section: "live" },
    { label: "Équipes avec logo", value: withLogo, suffix: `sur ${state.teams.length}`, section: "teams" },
  ];

  return (
    <div className="space-y-6">
      <ul className="grid grid-cols-2 gap-3">
        {tiles.map((tile) => (
          <li key={tile.label}>
            <button
              onClick={() => go(tile.section)}
              disabled={tile.section === "overview"}
              className="card w-full p-4 text-left transition-transform enabled:active:scale-[0.97]"
            >
              <p className="font-display text-[38px] leading-none">
                <CountUp value={tile.value} />
                {tile.suffix && <span className="ml-1.5 font-sans text-xs font-medium tracking-normal text-dust">{tile.suffix}</span>}
              </p>
              <p className="mt-2 text-[13px] text-dust">{tile.label}</p>
            </button>
          </li>
        ))}
      </ul>

      {next && (
        <section className="card p-4">
          <p className="text-[13px] text-dust">Prochaine deadline</p>
          <p className="mt-0.5 font-semibold">
            {next.name}, {fmtDay(next.deadline_at).toLowerCase()} à {fmtTime(next.deadline_at)}
          </p>
          <p className="tabular mt-0.5 text-sm text-marker">Verrouillage des équipes dans {fmtCountdown(next.deadline_at - now)}</p>
        </section>
      )}

      <section>
        <h2 className="mb-2.5 px-1 text-[19px] font-bold tracking-tight">À faire</h2>
        <ul className="card overflow-hidden">
          {(
            [
              ["live", live ? "Saisir les actions du match en direct" : "Lancer le prochain match", "Buts, passes décisives et cartons, en un appui"],
              [
                "teams",
                "Logos et couleurs des équipes",
                withLogo === state.teams.length
                  ? "Les " + withLogo + " équipes ont leur logo. Tu peux en remplacer un ou ajuster un maillot."
                  : state.teams.length - withLogo + " équipes utilisent encore un écusson provisoire",
              ],
              ["players", noRoster.length ? "Compléter les effectifs" : "Vérifier les effectifs et les prix", rosterDetail],
              ["calendar", "Importer le calendrier d'une phase", "Fichier JSON validé avant l'enregistrement"],
            ] as [AdminSection, string, string][]
          ).map(([section, title, detail]) => (
            <li key={section} className="border-b border-white/8 last:border-0">
              <button onClick={() => go(section)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors active:bg-white/8">
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{title}</span>
                  <span className="block text-xs text-dust">{detail}</span>
                </span>
                <ChevronIcon size={17} className="text-dust" />
              </button>
            </li>
          ))}
        </ul>
      </section>

      {state.mode === "demo" && (
        <section className="card p-4">
          <p className="font-semibold">Données de démonstration</p>
          <p className="mt-1 text-[13px] text-dust">
            Les logos, couleurs, joueurs et barème modifiés ici sont gardés sur cet appareil. Tu peux tout remettre à zéro.
          </p>
          {confirmReset ? (
            <div className="fade-in mt-3 grid grid-cols-2 gap-2">
              <button className="btn btn-ghost" onClick={() => setConfirmReset(false)}>
                Annuler
              </button>
              <button className="btn btn-danger" onClick={resetDemo}>
                Tout effacer
              </button>
            </div>
          ) : (
            <button className="btn btn-ghost mt-3" onClick={() => setConfirmReset(true)}>
              Réinitialiser la démo
            </button>
          )}
        </section>
      )}
    </div>
  );
}
