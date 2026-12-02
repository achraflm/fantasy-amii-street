"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { currentPhase, squadPoints, useAppState } from "@/lib/store";
import { useNow } from "@/lib/useNow";
import { CalendarIcon, CheckIcon, HomeIcon, ShirtIcon, TrophyIcon, UserIcon } from "./Icons";
import Logo from "./Logo";
import NoticeBell from "./NoticeBell";

const TABS = [
  { href: "/", label: "Accueil", icon: HomeIcon },
  { href: "/equipe", label: "Équipe", icon: ShirtIcon },
  { href: "/matchs", label: "Matchs", icon: CalendarIcon },
  { href: "/classement", label: "Classement", icon: TrophyIcon },
  { href: "/profil", label: "Profil", icon: UserIcon },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

/** Cadre commun : en-tête en verre, barre d'onglets flottante sur mobile, notifications. */
export default function AppShell({ children }: { children: ReactNode }) {
  const state = useAppState();
  const pathname = usePathname();
  const now = useNow();

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  const bare = pathname.startsWith("/connexion");
  const phase = state ? currentPhase(state, now) : undefined;
  const points = state && phase ? squadPoints(state, state.squads[phase.id], phase.id) : 0;
  // Le profil reste allumé dans l'administration et la liste des équipes, qui s'ouvrent depuis lui.
  const section = pathname.startsWith("/admin") || pathname.startsWith("/clubs") ? "/profil" : pathname;
  const activeIndex = TABS.findIndex((tab) => isActive(section, tab.href));

  return (
    <div className="flex min-h-dvh flex-col">
      {!bare && (
        <header className="glass-bar sticky top-0 z-30" style={{ paddingTop: "var(--safe-top)" }}>
          <div className="mx-auto flex h-[58px] w-full max-w-5xl items-center justify-between gap-4 px-4">
            <Link href="/" aria-label="Accueil, Fantasy Arti Street" className="transition-transform active:scale-95">
              <Logo />
            </Link>
            <nav className="hidden items-center gap-1 md:flex" aria-label="Navigation principale">
              {TABS.map((tab, i) => (
                <Link
                  key={tab.href}
                  href={tab.href}
                  aria-current={i === activeIndex ? "page" : undefined}
                  className={`rounded-full px-3.5 py-2 text-sm font-semibold transition-colors ${
                    i === activeIndex ? "bg-white/90 text-black" : "text-dust hover:bg-white/10 hover:text-chalk"
                  }`}
                >
                  {tab.label}
                </Link>
              ))}
            </nav>
            {state &&
              (state.user ? (
                <div className="flex items-center gap-2">
                  <NoticeBell state={state} />
                  <Link href="/equipe" className="chip h-9 px-3.5" aria-label={`${points} points sur la phase en cours`}>
                    <span key={points} className="bump tabular font-display text-[17px]">
                      {points}
                    </span>
                    <span className="font-medium text-dust">pts</span>
                  </Link>
                </div>
              ) : (
                <Link href="/connexion" className="chip h-9 px-3.5 text-marker">
                  Se connecter
                </Link>
              ))}
          </div>
        </header>
      )}

      <main key={pathname} className={`page-enter mx-auto w-full max-w-5xl flex-1 px-4 ${bare ? "" : "pt-5 pb-32 md:pb-14"}`}>
        {children}
      </main>

      {!bare && (
        <nav
          aria-label="Navigation principale"
          className="glass-bar fixed inset-x-3 z-30 mx-auto max-w-[440px] rounded-full md:hidden"
          style={{ bottom: "calc(10px + var(--safe-bottom))" }}
        >
          <ul className="relative grid grid-cols-5 p-1.5">
            {/* Pastille de verre qui glisse sous l'onglet actif */}
            <li
              aria-hidden
              className="pointer-events-none absolute inset-y-1.5 left-1.5 w-[calc((100%-12px)/5)] rounded-full bg-white/14 shadow-[inset_0_1px_0_rgb(255_255_255/0.3),inset_0_0_0_1px_rgb(255_255_255/0.1)] transition-[transform,opacity] duration-500 ease-[var(--ease-spring)]"
              style={{ transform: `translateX(${Math.max(0, activeIndex) * 100}%)`, opacity: activeIndex < 0 ? 0 : 1 }}
            />
            {TABS.map((tab, i) => {
              const active = i === activeIndex;
              return (
                <li key={tab.href} className="relative">
                  <Link
                    href={tab.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex h-[52px] flex-col items-center justify-center gap-0.5 rounded-full text-[10.5px] font-semibold transition-[color,transform] duration-300 active:scale-90 ${
                      active ? "text-marker" : "text-dust"
                    }`}
                  >
                    <tab.icon size={22} strokeWidth={active ? 2.3 : 1.8} />
                    {tab.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}

      {state?.toast && (
        <div
          className="pointer-events-none fixed inset-x-0 z-[60] flex justify-center px-4 md:bottom-8"
          style={{ bottom: "calc(92px + var(--safe-bottom))" }}
          role="status"
        >
          <div
            key={state.toast.id}
            className="toast-in glass-bar flex items-center gap-2.5 rounded-full py-2.5 pr-4 pl-2.5 text-sm font-semibold"
          >
            <span
              className={`grid size-6 place-items-center rounded-full text-black ${state.toast.tone === "ok" ? "bg-marker" : "bg-spray"}`}
            >
              {state.toast.tone === "ok" ? <CheckIcon size={15} strokeWidth={3.2} /> : "!"}
            </span>
            {state.toast.text}
          </div>
        </div>
      )}
    </div>
  );
}
