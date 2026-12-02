"use client";

import Link from "next/link";
import { useState, type ComponentType } from "react";
import { CalendarIcon, GridIcon, PulseIcon, ShieldIcon, StarIcon, UsersIcon } from "@/components/Icons";
import { useStore } from "@/lib/store";
import CalendarSection from "./admin/CalendarSection";
import LiveSection from "./admin/LiveSection";
import Overview from "./admin/Overview";
import PlayersSection from "./admin/PlayersSection";
import ScoringSection from "./admin/ScoringSection";
import TeamsSection from "./admin/TeamsSection";

export type AdminSection = "overview" | "live" | "teams" | "players" | "calendar" | "scoring";

const SECTIONS: { id: AdminSection; label: string; icon: ComponentType<{ size?: number }> }[] = [
  { id: "overview", label: "Vue d'ensemble", icon: GridIcon },
  { id: "live", label: "Direct", icon: PulseIcon },
  { id: "teams", label: "Équipes", icon: ShieldIcon },
  { id: "players", label: "Joueurs", icon: UsersIcon },
  { id: "calendar", label: "Calendrier", icon: CalendarIcon },
  { id: "scoring", label: "Barème", icon: StarIcon },
];

/** Administration du tournoi, réservée aux organisateurs (profiles.role = 'admin'). */
export default function AdminScreen() {
  const state = useStore();
  const [section, setSection] = useState<AdminSection>("overview");

  if (state.user?.role !== "admin") {
    return (
      <div className="card mx-auto mt-6 max-w-md p-6 text-center">
        <h1 className="text-xl font-bold tracking-tight">Espace réservé aux organisateurs</h1>
        <p className="mt-2 text-sm text-dust">Connecte-toi avec un compte organisateur pour gérer le tournoi.</p>
        <Link href="/connexion" className="btn btn-primary mt-5">
          Se connecter
        </Link>
      </div>
    );
  }

  const liveCount = state.matches.filter((m) => m.status === "live").length;

  return (
    <div className="mx-auto max-w-4xl md:grid md:grid-cols-[210px_1fr] md:items-start md:gap-7">
      <aside className="md:sticky md:top-24">
        <h1 className="text-[30px] font-bold tracking-tight">Administration</h1>
        <nav
          aria-label="Sections de l'administration"
          className="no-scrollbar -mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-col md:gap-0.5 md:overflow-visible md:rounded-[24px] md:bg-white/8 md:p-2 md:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.1)] md:backdrop-blur-2xl"
        >
          {SECTIONS.map((s) => {
            const active = s.id === section;
            return (
              <button
                key={s.id}
                onClick={() => setSection(s.id)}
                aria-current={active ? "page" : undefined}
                className={`flex h-10 shrink-0 items-center gap-2 rounded-full px-3.5 text-[13px] font-semibold transition-colors md:h-11 md:rounded-[16px] md:text-sm ${
                  active ? "bg-white/90 text-black" : "bg-white/10 text-dust md:bg-transparent md:hover:bg-white/8"
                }`}
              >
                <s.icon size={17} />
                {s.label}
                {s.id === "live" && liveCount > 0 && <span className="live-dot ml-auto" />}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* `key` : chaque section arrive avec la même animation qu'un changement d'écran */}
      <div key={section} className="page-enter mt-5 min-w-0 md:mt-1">
        {section === "overview" && <Overview state={state} go={setSection} />}
        {section === "live" && <LiveSection state={state} />}
        {section === "teams" && <TeamsSection state={state} />}
        {section === "players" && <PlayersSection state={state} />}
        {section === "calendar" && <CalendarSection state={state} />}
        {section === "scoring" && <ScoringSection state={state} />}
      </div>
    </div>
  );
}
