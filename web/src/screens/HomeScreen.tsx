"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import CountUp from "@/components/CountUp";
import Crest from "@/components/Crest";
import { BellIcon, ChevronIcon } from "@/components/Icons";
import Jersey from "@/components/Jersey";
import LiveWidget from "@/components/LiveWidget";
import Logo from "@/components/Logo";
import MatchRow from "@/components/MatchRow";
import { BUDGET } from "@/lib/demo";
import { fmtCountdown, fmtDay, fmtDayNumber, fmtMonth, fmtTime } from "@/lib/format";
import { currentPhase, getIndex, isAnnounced, openPhase, squadIsComplete, squadPoints, standings, useStore } from "@/lib/store";
import { useNow } from "@/lib/useNow";

function Section({ title, href, link, children, className = "" }: { title: string; href?: string; link?: string; children: ReactNode; className?: string }) {
  return (
    <section className={className}>
      <div className="mb-2.5 flex items-baseline justify-between gap-3 px-1">
        <h2 className="min-w-0 truncate text-[19px] font-bold tracking-tight">{title}</h2>
        {href && (
          <Link href={href} className="flex shrink-0 items-center gap-0.5 text-sm font-semibold whitespace-nowrap text-marker">
            {link} <ChevronIcon size={15} />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

const RING = 2 * Math.PI * 34;

/** « Yassine El Amrani » → « El Amrani » ; un nom d'un seul mot reste entier. */
const lastName = (name: string) => name.split(" ").slice(1).join(" ") || name;

/** Anneau qui se vide à l'approche de la deadline, avec la date au centre. */
function DeadlineRing({ fraction, day, month }: { fraction: number; day: string; month: string }) {
  return (
    <div className="relative grid size-[92px] shrink-0 place-items-center">
      <svg viewBox="0 0 80 80" className="absolute inset-0 size-full -rotate-90" aria-hidden>
        <defs>
          <linearGradient id="ring-gradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f6e92e" />
            <stop offset="1" stopColor="#ff4fbe" />
          </linearGradient>
        </defs>
        <circle cx="40" cy="40" r="34" fill="none" stroke="rgb(255 255 255 / 0.12)" strokeWidth="6" />
        <circle
          className="ring-draw"
          cx="40"
          cy="40"
          r="34"
          fill="none"
          stroke="url(#ring-gradient)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={RING}
          strokeDashoffset={RING * (1 - fraction)}
          style={{ "--ring": RING } as React.CSSProperties}
        />
      </svg>
      <p className="text-center leading-none">
        <span className="tabular block font-display text-[30px]">{day}</span>
        <span className="mt-0.5 block text-[11px] font-semibold text-dust">{month}</span>
      </p>
    </div>
  );
}

export default function HomeScreen() {
  const state = useStore();
  const now = useNow();
  const index = getIndex(state);
  const current = currentPhase(state, now);
  const next = openPhase(state, now);
  const live = state.matches.find((m) => m.status === "live");
  const upcoming = state.matches
    .filter((m) => m.status === "scheduled")
    .sort((a, b) => a.kickoff_at - b.kickoff_at)
    .slice(0, 4);

  const squad = current ? state.squads[current.id] : undefined;
  const points = current ? squadPoints(state, squad, current.id) : 0;
  const table = standings(state);
  const me = table.find((row) => row.me);
  // Ceux qui marquent pour moi sur la phase en cours : les 5 titulaires puis l'entraîneur.
  const scorers = [...(squad?.starters ?? []), squad?.coach ?? null]
    .map((id) => (id ? index.player.get(id) : undefined))
    .filter((p) => p !== undefined);
  const nextSquad = next ? state.squads[next.id] : undefined;
  const nextReady = Boolean(nextSquad && squadIsComplete(nextSquad));
  // Part du temps restant entre la deadline précédente et la prochaine.
  const windowStart = current?.deadline_at ?? (next ? next.deadline_at - 3 * 86_400_000 : 0);
  const fraction = next ? Math.max(0.03, Math.min(1, (next.deadline_at - now) / (next.deadline_at - windowStart))) : 0;

  return (
    <div className="stagger grid gap-x-6 gap-y-7 md:grid-cols-2 md:items-start">
      <h1 className="md:col-span-2">
        <Logo variant="banner" />
      </h1>

      {/* Journée ouverte mais pas encore annoncée : on invite à composer, sans compte à rebours fictif */}
      {next && !isAnnounced(state, next.id) && (
        <section className="card flex items-start gap-4 p-4" aria-label="Avant l'annonce de la journée">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-marker/15 text-marker">
            <BellIcon size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{next.short} : prépare ton équipe</p>
            <p className="mt-0.5 text-[13px] text-dust">
              {nextReady
                ? "Ton équipe est enregistrée. Tu seras notifié dès l'annonce de la journée, avec sa deadline."
                : "La journée n'est pas encore annoncée. Compose ton équipe maintenant : elle est enregistrée et modifiable jusqu'à la deadline."}
            </p>
            <Link href="/equipe" className="btn btn-primary mt-3 min-h-[42px] px-4 text-sm">
              {nextReady ? "Voir mon équipe" : "Composer mon équipe"}
            </Link>
          </div>
        </section>
      )}

      {/* Prochaine deadline */}
      {next && isAnnounced(state, next.id) && (
        <section className="card flex items-center gap-4 p-4" aria-label="Prochaine deadline">
          <DeadlineRing fraction={fraction} day={fmtDayNumber(next.deadline_at)} month={fmtMonth(next.deadline_at)} />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] text-dust">
              {next.short}, verrouillage {fmtDay(next.deadline_at).split(" ")[0].toLowerCase()} à {fmtTime(next.deadline_at)}
            </p>
            <p className="tabular mt-0.5 font-display text-[28px] leading-tight">{fmtCountdown(next.deadline_at - now)}</p>
            <Link href="/equipe" className="btn btn-primary mt-2.5 min-h-[42px] px-4 text-sm">
              {nextReady ? "Modifier mon équipe" : "Composer mon équipe"}
            </Link>
          </div>
        </section>
      )}

      {state.phases.length === 0 && (
        <section className="card p-5">
          <h2 className="text-[19px] font-bold tracking-tight">Le coup d&apos;envoi approche</h2>
          <p className="mt-1 text-sm text-dust">
            Le calendrier n&apos;est pas encore publié. En attendant, découvre les {state.teams.length} équipes et leurs effectifs.
          </p>
          <Link href="/clubs" className="btn btn-ghost mt-4">
            Voir les équipes
          </Link>
        </section>
      )}

      {live && <LiveWidget state={state} match={live} now={now} />}

      {/* Mon équipe sur la phase en cours */}
      {state.user && current && squad && (
        <Section title={`Mes points, ${current.short.toLowerCase()}`} href="/equipe" link="Mon équipe">
          <Link href="/equipe" className="card block p-5 transition-transform active:scale-[0.985]">
            <div className="flex items-end justify-between gap-4">
              <p className="font-display text-[60px] leading-[0.85]">
                <CountUp value={points} />
                <span className="ml-2 font-sans text-sm font-medium tracking-normal text-dust">points</span>
              </p>
              {me && (
                <p className="text-right text-[13px] text-dust">
                  <span className="tabular block font-display text-[26px] leading-none text-chalk">
                    {me.rank === 1 ? "1er" : `${me.rank}e`}
                  </span>
                  sur {table.length} au général
                </p>
              )}
            </div>
            <ul className="mt-5 flex border-t border-white/10 pt-4">
              {scorers.map((player, i) => {
                const team = index.team.get(player.team_id)!;
                const pts = index.byPhase.get(`${current.id}:${player.id}`) ?? 0;
                const isCoach = player.position === "COACH";
                return (
                  <li
                    key={player.id}
                    className={`pop flex min-w-0 flex-1 flex-col items-center gap-0.5 text-center ${isCoach ? "ml-1 border-l border-white/10 pl-1" : ""}`}
                    style={{ animationDelay: `${300 + i * 60}ms` }}
                  >
                    <Jersey primary={team.kit_primary_color} secondary={team.kit_secondary_color} size={scorers.length > 5 ? 34 : 38} label={team.name} />
                    <span className="w-full truncate text-[10.5px] text-dust">{isCoach ? "Coach" : lastName(player.name)}</span>
                    <span className={`tabular text-sm font-bold ${pts < 0 ? "text-spray" : ""}`}>{pts}</span>
                  </li>
                );
              })}
            </ul>
            {squad.transfer_cost ? (
              <p className="mt-3 text-xs text-spray">Dont {-squad.transfer_cost} pts de pénalité de transferts.</p>
            ) : null}
          </Link>
        </Section>
      )}

      {!state.user && (
        <section className="card p-5">
          <h2 className="text-[19px] font-bold tracking-tight">Rejoins le classement</h2>
          <p className="mt-1 text-sm text-dust">Connecte-toi pour composer ton équipe : 5 titulaires, 1 remplaçant et 1 entraîneur, avec {BUDGET} M de budget.</p>
          <Link href="/connexion" className="btn btn-primary mt-4">
            Se connecter
          </Link>
        </section>
      )}

      <Section title="Prochains matchs" href="/matchs" link="Calendrier">
        {upcoming.length ? (
          <ul className="card overflow-hidden">
            {upcoming.map((m) => (
              <MatchRow key={m.id} state={state} match={m} now={now} />
            ))}
          </ul>
        ) : (
          <p className="card p-4 text-sm text-dust">
            {state.matches.length ? "Les prochaines affiches seront connues à la fin de la phase en cours." : "Aucun match programmé pour le moment."}
          </p>
        )}
      </Section>

      <Section title="Classement général" href={table.length ? "/classement" : undefined} link="Voir tout">
        {table.length === 0 && (
          <p className="card p-4 text-sm text-dust">Personne n&apos;est encore inscrit. Crée ton équipe pour ouvrir le classement.</p>
        )}
        <ol className={`card overflow-hidden ${table.length ? "" : "hidden"}`}>
          {[...table.slice(0, 3), ...(me && me.rank > 3 ? [me] : [])].map((row) => (
            <li key={row.id} className={`flex items-center gap-3 border-b border-white/8 px-4 py-3 last:border-0 ${row.me ? "bg-marker/12" : ""}`}>
              <span className="tabular w-7 font-display text-lg leading-none text-dust">{row.rank}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{row.team_name}</span>
                <span className="block truncate text-xs text-dust">{row.me ? "Toi" : row.name}</span>
              </span>
              <span className="tabular font-display text-lg leading-none">{row.points}</span>
            </li>
          ))}
        </ol>
      </Section>

      <Section title={`Les ${state.teams.length} équipes`} href="/clubs" link="Effectifs" className="min-w-0 md:col-span-2">
        <ul className="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-2">
          {state.teams.map((team) => (
            <li key={team.id}>
              <Link
                href="/clubs"
                className="card flex w-[78px] flex-col items-center gap-1.5 rounded-[20px] px-1 py-3.5 transition-transform active:scale-95"
                title={team.name}
              >
                <Crest team={team} size={46} />
                <span className="text-[10.5px] font-semibold text-dust">{team.short_name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
