"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { ChevronIcon, DownloadIcon, ShieldIcon, UserIcon } from "@/components/Icons";
import { BUDGET } from "@/lib/demo";
import { EVENT_LABEL, fmtPoints } from "@/lib/format";
import { setTeamName, signOut, toast, useStore } from "@/lib/store";
import type { EventType } from "@/lib/types";

interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
}

const RULES: [EventType, string][] = [
  ["participation", "Sur le terrain au coup d'envoi"],
  ["goal", "But dans le temps réglementaire"],
  ["assist", "Dernière passe avant un but"],
  ["clean_sheet", "Aucun but encaissé (gardien)"],
  ["yellow_card", "Avertissement"],
  ["red_card", "Expulsion"],
  ["own_goal", "But contre sa propre équipe"],
];

// iPhone ou iPad dans Safari, app pas encore installée : Apple ne propose pas de bouton d'installation,
// il faut passer par le menu Partager.
const noop = () => () => {};
function useNeedsIosInstallHint() {
  return useSyncExternalStore(
    noop,
    () => {
      const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      return ios && !window.matchMedia("(display-mode: standalone)").matches;
    },
    () => false,
  );
}

function Row({ href, icon, title, detail }: { href: string; icon: ReactNode; title: string; detail?: string }) {
  return (
    <Link href={href} className="flex items-center gap-3.5 border-b border-white/8 px-4 py-3.5 transition-colors last:border-0 active:bg-white/8">
      <span className="grid size-9 shrink-0 place-items-center rounded-[11px] bg-white/12 text-marker">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        {detail && <span className="block text-xs text-dust">{detail}</span>}
      </span>
      <ChevronIcon size={17} className="text-dust" />
    </Link>
  );
}

export default function ProfileScreen() {
  const state = useStore();
  const [name, setName] = useState(state.teamName);
  const [install, setInstall] = useState<InstallPrompt | null>(null);
  const iosHint = useNeedsIosInstallHint();

  // Android et ordinateur : le navigateur signale quand l'app peut être installée.
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstall(e as InstallPrompt);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  return (
    <div className="stagger mx-auto max-w-xl space-y-7">
      <h1 className="text-[30px] font-bold tracking-tight">Profil</h1>

      {state.user ? (
        <section className="card p-5">
          <div className="flex items-center gap-3.5">
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-gradient-to-br from-spray to-marker text-black">
              <UserIcon size={24} strokeWidth={2.2} />
            </span>
            <div className="min-w-0">
              <p className="truncate font-semibold">{state.user.name}</p>
              <p className="truncate text-sm text-dust">{state.user.email}</p>
            </div>
            {state.user.role === "admin" && <span className="chip ml-auto">Organisateur</span>}
          </div>
          <form
            className="mt-5 flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim()) return;
              setTeamName(name.trim());
              toast("Nom d'équipe enregistré");
            }}
          >
            <label className="min-w-0 flex-1 text-sm font-semibold">
              Nom de mon équipe
              <input className="field mt-1.5 font-normal" value={name} maxLength={28} onChange={(e) => setName(e.target.value)} />
            </label>
            <button className="btn btn-ghost" disabled={!name.trim() || name.trim() === state.teamName}>
              Enregistrer
            </button>
          </form>
        </section>
      ) : (
        <section className="card p-5">
          <p className="font-semibold">Tu n&apos;es pas connecté</p>
          <p className="mt-1 text-sm text-dust">Connecte-toi pour retrouver ton équipe et ton classement.</p>
          <Link href="/connexion" className="btn btn-primary mt-4">
            Se connecter
          </Link>
        </section>
      )}

      <nav className="card overflow-hidden" aria-label="Raccourcis">
        {state.user?.role === "admin" && (
          <Row
            href="/admin"
            icon={<ShieldIcon size={19} />}
            title="Administration"
            detail="Matchs en direct, équipes et logos, joueurs, calendrier, barème"
          />
        )}
        <Row href="/clubs" icon={<ShieldIcon size={19} />} title="Les 32 équipes" detail="Effectifs et points des joueurs" />
        {install && (
          <button
            className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors active:bg-white/8"
            onClick={async () => {
              await install.prompt();
              setInstall(null);
            }}
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-[11px] bg-white/12 text-marker">
              <DownloadIcon size={19} />
            </span>
            <span className="flex-1">
              <span className="block font-semibold">Installer l&apos;application</span>
              <span className="block text-xs text-dust">Ajoute Arti Street à ton écran d&apos;accueil.</span>
            </span>
          </button>
        )}
      </nav>

      {iosHint && (
        <section className="card p-4 text-sm">
          <p className="font-semibold">Installer sur iPhone</p>
          <p className="mt-1 text-dust">
            Dans Safari, touche le bouton Partager puis « Sur l&apos;écran d&apos;accueil ». L&apos;app s&apos;ouvre ensuite en plein écran, comme une app native.
          </p>
        </section>
      )}

      <section>
        <h2 className="mb-2.5 px-1 text-[19px] font-bold tracking-tight">Comment ça marche</h2>
        <div className="card space-y-2 p-4 text-sm text-dust">
          <p>
            Tu choisis <strong className="text-chalk">1 gardien, 4 joueurs titulaires, 1 remplaçant et 1 entraîneur</strong> parmi les équipes du tournoi, avec un budget de{" "}
            <strong className="text-chalk">{BUDGET} M</strong>.
          </p>
          <p>
            Seuls les titulaires et l&apos;entraîneur marquent des points. L&apos;équipe se verrouille à la deadline de chaque phase, puis tu peux la modifier pour la suivante.
          </p>
          <p>
            <strong className="text-chalk">Capitaine (C) :</strong> choisis 1 capitaine parmi tes 5 titulaires — ses points sont <strong className="text-marker">doublés (×2)</strong>.
          </p>
          <p>
            <strong className="text-chalk">Transferts :</strong> 1 transfert gratuit par journée, cumulable jusqu&apos;à <strong className="text-chalk">5 transferts max</strong> si non utilisé (les échanges titulaires ↔ banc sont gratuits). Chaque transfert supplémentaire coûte <strong className="text-spray">-4 pts</strong>.
          </p>
          <p>
            <strong className="text-chalk">Barème entraîneur :</strong> défaite 0 pt · match nul +1 pt · victoire +2 pts · écart ≥ 2 buts : +3 pts (puis +1 pt par palier de 2 buts d&apos;écart : écart 4 → +4 pts, écart 6 → +5 pts…).
          </p>
        </div>
        <table className="card mt-3 w-full overflow-hidden text-sm">
          <caption className="sr-only">Barème des points</caption>
          <tbody>
            {RULES.map(([type, detail]) => (
              <tr key={type} className="border-b border-white/8 last:border-0">
                <th scope="row" className="px-4 py-3 text-left font-normal">
                  <span className="block font-semibold">{EVENT_LABEL[type]}</span>
                  <span className="block text-xs text-dust">{detail}</span>
                </th>
                <td className={`tabular px-4 text-right font-display text-lg ${state.scoring[type] < 0 ? "text-spray" : "text-marker"}`}>
                  {fmtPoints(state.scoring[type])}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {state.user && (
        <button
          className="btn btn-ghost w-full"
          onClick={() => {
            signOut();
            toast("Tu es déconnecté");
          }}
        >
          Se déconnecter
        </button>
      )}

      <p className="pb-2 text-center text-xs text-dust">
        Arti Street League, édition 11. Organisé par l&apos;AMII.{" "}
        <Link href="/confidentialite" className="underline underline-offset-2">
          Confidentialité
        </Link>
      </p>
    </div>
  );
}
